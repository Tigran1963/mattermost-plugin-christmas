import {fetchFlakeCount} from 'client';
import {useEffect, useLayoutEffect, useState} from 'react';
import {createPortal} from 'react-dom';

import stylesheet from './christmas_decorations.css';
import Snow from './snow';

export const snowUpdates = new EventTarget();

export default function ChristmasDecorations() {
    const [flakeCount, setFlakeCount] = useState(12);
    const header = document.getElementById('global-header');
    const root = document.getElementById('root');

    useLayoutEffect(() => {
        header?.classList.add('Christmas-GarlandHost');
        return () => header?.classList.remove('Christmas-GarlandHost');
    }, [header]);

    useEffect(() => {
        let pending: AbortController | undefined;
        const refresh = async () => {
            pending?.abort();
            const request = new AbortController();
            pending = request;
            try {
                const count = await fetchFlakeCount(request.signal);
                if (!request.signal.aborted) {
                    setFlakeCount(count);
                }
            } catch {
                // Keep the last known density until the next successful refresh.
            }
        };

        snowUpdates.addEventListener('change', refresh);
        refresh();
        return () => {
            snowUpdates.removeEventListener('change', refresh);
            pending?.abort();
        };
    }, []);

    return (
        <>
            {createPortal(<style id='Christmas-Decorations'>{stylesheet}</style>, document.head)}
            {header && createPortal((
                <div
                    className='Christmas-Garland'
                    aria-hidden='true'
                />
            ), header)}
            {root && createPortal((
                <div
                    className='Christmas-Garland Christmas-Garland--narrow'
                    aria-hidden='true'
                />
            ), root)}
            {createPortal(<Snow count={flakeCount}/>, document.body)}
        </>
    );
}
