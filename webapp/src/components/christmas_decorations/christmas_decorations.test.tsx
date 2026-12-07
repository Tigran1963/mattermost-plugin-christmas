import {act, render, waitFor} from '@testing-library/react';
import {fetchFlakeCount} from 'client';

import ChristmasDecorations, {snowUpdates} from './christmas_decorations';

jest.mock('client');
jest.mock('./christmas_decorations.css', () => '');
jest.mock('./snow', () => ({count}: {count: number}) => <canvas data-flakes={count}/>);

test('refreshes the snow density and removes both decorations on unmount', async () => {
    jest.mocked(fetchFlakeCount).mockResolvedValueOnce(12).mockResolvedValueOnce(36);
    const header = document.createElement('header');
    header.id = 'global-header';
    const root = document.createElement('div');
    root.id = 'root';
    root.append(header);
    document.body.append(root);

    try {
        const {unmount} = render(<ChristmasDecorations/>);
        expect(header.querySelector('.Christmas-Garland')).toHaveAttribute('aria-hidden', 'true');
        expect(root.querySelector('.Christmas-Garland--narrow')).toHaveAttribute('aria-hidden', 'true');
        expect(header).toHaveClass('Christmas-GarlandHost');
        expect(document.head.querySelector('#Christmas-Decorations')).toBeInTheDocument();
        await waitFor(() => expect(fetchFlakeCount).toHaveBeenCalledTimes(1));

        await act(async () => {
            snowUpdates.dispatchEvent(new Event('change'));
        });
        expect(document.querySelector('canvas')).toHaveAttribute('data-flakes', '36');

        unmount();
        expect(header).not.toHaveClass('Christmas-GarlandHost');
        expect(header.querySelector('.Christmas-Garland')).toBeNull();
        expect(root.querySelector('.Christmas-Garland--narrow')).toBeNull();
        expect(document.querySelector('canvas')).toBeNull();
        expect(document.head.querySelector('#Christmas-Decorations')).toBeNull();
        snowUpdates.dispatchEvent(new Event('change'));
        expect(fetchFlakeCount).toHaveBeenCalledTimes(2);
    } finally {
        root.remove();
    }
});
