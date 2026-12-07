package main

import (
	"encoding/json"
	"fmt"
	"net/http"
	"sync"
	"sync/atomic"

	"github.com/mattermost/mattermost/server/public/model"
	"github.com/mattermost/mattermost/server/public/plugin"
)

const defaultFlakeCount = 12

type Plugin struct {
	plugin.MattermostPlugin
	configurationLock sync.Mutex
	flakeCount        atomic.Int32
}

func (p *Plugin) OnConfigurationChange() error {
	// Serialize the read and update so overlapping hooks cannot store an older value last.
	p.configurationLock.Lock()
	var config struct {
		SnowIntensity string
	}
	if err := p.API.LoadPluginConfiguration(&config); err != nil {
		p.configurationLock.Unlock()
		return fmt.Errorf("load snow intensity: %w", err)
	}

	var count int32 = defaultFlakeCount
	switch config.SnowIntensity {
	case "medium":
		count = 24
	case "high":
		count = 36
	}

	// The initial hook runs before activation. Subsequent changes refresh open clients.
	previous := p.flakeCount.Swap(count)
	p.configurationLock.Unlock()
	if previous != 0 && previous != count {
		p.API.PublishWebSocketEvent("snow_changed", nil, &model.WebsocketBroadcast{})
	}
	return nil
}

func (p *Plugin) ServeHTTP(_ *plugin.Context, w http.ResponseWriter, r *http.Request) {
	if r.URL.Path != "/api/v1/snow" {
		http.NotFound(w, r)
		return
	}
	if r.Header.Get("Mattermost-User-ID") == "" {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}
	if r.Method != http.MethodGet {
		w.Header().Set("Allow", http.MethodGet)
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	// The response is a display budget for signed-in viewers of any channel.
	count := p.flakeCount.Load()
	if count == 0 {
		count = defaultFlakeCount
	}
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	if err := json.NewEncoder(w).Encode(struct {
		Flakes int32 `json:"flakes"`
	}{Flakes: count}); err != nil {
		p.API.LogDebug("Could not send snow display budget", "err", err.Error())
	}
}
