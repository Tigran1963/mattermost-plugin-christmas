import manifest from 'manifest';

let basePath = '';

// Keep requests same-origin when a server is accessed through another hostname.
export function setSiteURL(siteURL: string | undefined) {
    basePath = siteURL ? new URL(siteURL).pathname.replace(/\/$/, '') : '';
}

export async function fetchFlakeCount(signal: AbortSignal): Promise<number> {
    const response = await fetch(
        `${basePath}/plugins/${manifest.id}/api/v1/snow`,
        {signal},
    );
    if (!response.ok) {
        throw new Error(`Could not load snow intensity (${response.status})`);
    }
    const {flakes} = await response.json();
    if (!Number.isInteger(flakes) || flakes < 1 || flakes > 36) {
        throw new Error('Invalid snow intensity');
    }
    return flakes;
}
