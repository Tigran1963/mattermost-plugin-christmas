import {setSiteURL} from 'client';
import manifest from 'manifest';
import type {Store} from 'redux';

import type {GlobalState} from '@mattermost/types/store';

import ChristmasDecorations, {snowUpdates} from 'components/christmas_decorations/christmas_decorations';

import type {PluginRegistry} from 'types/mattermost-webapp';

export default class Plugin {
    public initialize(registry: PluginRegistry, store: Store<GlobalState>) {
        setSiteURL(store.getState().entities.general.config.SiteURL);
        registry.registerRootComponent(ChristmasDecorations);

        const refreshSnow = () => snowUpdates.dispatchEvent(new Event('change'));
        registry.registerWebSocketEventHandler(`custom_${manifest.id}_snow_changed`, refreshSnow);
        registry.registerReconnectHandler(refreshSnow);
    }
}

declare global {
    interface Window {
        registerPlugin(pluginId: string, plugin: Plugin): void;
    }
}

window.registerPlugin(manifest.id, new Plugin());
