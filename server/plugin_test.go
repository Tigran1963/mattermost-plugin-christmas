package main

import (
	"io"
	"net/http"
	"net/http/httptest"
	"sync/atomic"
	"testing"
	"time"

	"github.com/mattermost/mattermost/server/public/model"
	"github.com/mattermost/mattermost/server/public/plugin"
	"github.com/mattermost/mattermost/server/public/pluginapi/testhelper"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestSnowEndpointRequiresSession(t *testing.T) {
	p := &Plugin{}
	req := httptest.NewRequest(http.MethodGet, "/api/v1/snow", nil)
	w := httptest.NewRecorder()
	p.ServeHTTP(nil, w, req)
	require.Equal(t, http.StatusUnauthorized, w.Code)
}

type overlappingConfiguration struct {
	plugin.API
	loads        atomic.Int32
	firstRead    chan struct{}
	releaseFirst chan struct{}
}

func (api *overlappingConfiguration) LoadPluginConfiguration(dest any) error {
	config := dest.(*struct{ SnowIntensity string })
	if api.loads.Add(1) == 1 {
		config.SnowIntensity = "medium"
		close(api.firstRead)
		<-api.releaseFirst
	} else {
		config.SnowIntensity = "high"
	}
	return nil
}

func (api *overlappingConfiguration) PublishWebSocketEvent(string, map[string]any, *model.WebsocketBroadcast) {
}

func TestOverlappingConfigurationChangesKeepLatestSnowIntensity(t *testing.T) {
	api := &overlappingConfiguration{firstRead: make(chan struct{}), releaseFirst: make(chan struct{})}
	p := &Plugin{MattermostPlugin: plugin.MattermostPlugin{API: api}}
	firstDone := make(chan error, 1)
	go func() { firstDone <- p.OnConfigurationChange() }()
	<-api.firstRead

	secondStarted := make(chan struct{})
	secondDone := make(chan error, 1)
	go func() {
		close(secondStarted)
		secondDone <- p.OnConfigurationChange()
	}()
	<-secondStarted

	// Give an unserialized hook a chance to finish before the older read commits.
	select {
	case err := <-secondDone:
		secondDone <- err
	case <-time.After(50 * time.Millisecond):
	}
	close(api.releaseFirst)
	require.NoError(t, <-firstDone)
	require.NoError(t, <-secondDone)

	req := httptest.NewRequest(http.MethodGet, "/api/v1/snow", nil)
	req.Header.Set("Mattermost-User-ID", "test-user")
	w := httptest.NewRecorder()
	p.ServeHTTP(nil, w, req)
	require.Equal(t, http.StatusOK, w.Code)
	require.JSONEq(t, `{"flakes":36}`, w.Body.String())
}

func TestSnowEndpoint(t *testing.T) {
	th := testhelper.Setup(t)
	ctx := t.Context()
	url := th.ServerURL + "/plugins/" + testhelper.PluginID() + "/api/v1/snow"
	getSnow := func(token string) (int, string, error) {
		req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
		if err != nil {
			return 0, "", err
		}
		if token != "" {
			req.Header.Set("Authorization", "Bearer "+token)
		}
		resp, err := http.DefaultClient.Do(req)
		if err != nil {
			return 0, "", err
		}
		defer func() { _ = resp.Body.Close() }()
		body, err := io.ReadAll(resp.Body)
		return resp.StatusCode, string(body), err
	}

	status, _, err := getSnow("")
	require.NoError(t, err)
	require.Equal(t, http.StatusUnauthorized, status)
	status, body, err := getSnow(th.Client.AuthToken)
	require.NoError(t, err)
	require.Equal(t, http.StatusOK, status)
	require.JSONEq(t, `{"flakes":12}`, body)

	config, _, err := th.AdminClient.GetConfig(ctx)
	require.NoError(t, err)
	config.PluginSettings.Plugins[testhelper.PluginID()] = map[string]any{"SnowIntensity": "high"}
	_, _, err = th.AdminClient.UpdateConfig(ctx, config)
	require.NoError(t, err)

	require.EventuallyWithT(t, func(collect *assert.CollectT) {
		status, body, err := getSnow(th.Client.AuthToken)
		assert.NoError(collect, err)
		assert.Equal(collect, http.StatusOK, status)
		assert.JSONEq(collect, `{"flakes":36}`, body)
	}, 5*time.Second, 100*time.Millisecond)
}
