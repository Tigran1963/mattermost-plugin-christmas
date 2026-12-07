import {useEffect, useRef} from 'react';

const frameInterval = 84;
const edge = 4;

function makeFlakes(count: number, width: number, height: number) {
    return Array.from({length: count}, (_, index) => ({
        x: ((index + Math.random()) / count) * width,
        y: Math.random() * height,
        drift: (Math.random() - 0.5) * 11,
        speed: 13 + (Math.random() * 15),
        radius: 0.8 + (Math.random() * 0.7),
    }));
}

type Props = {count: number};

export default function Snow({count}: Props) {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) {
            return undefined;
        }

        const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
        let timer: number | undefined;
        const stop = () => window.clearInterval(timer);
        const start = () => {
            stop();
            if (motion.matches || document.hidden) {
                return;
            }

            const width = canvas.clientWidth;
            const height = canvas.clientHeight;
            if (!width || !height) {
                return;
            }

            // A CSS-pixel backing buffer keeps tiny flakes cheap on high-DPI displays.
            canvas.width = width;
            canvas.height = height;
            const context = canvas.getContext('2d');
            if (!context) {
                return;
            }

            const flakes = makeFlakes(width <= 768 ? Math.ceil(count / 2) : count, width, height);
            context.fillStyle = 'rgba(255, 255, 255, 0.52)';
            context.strokeStyle = 'rgba(72, 93, 120, 0.24)';
            let lastTime = performance.now();
            const draw = () => {
                const now = performance.now();
                const seconds = Math.min(now - lastTime, 150) / 1000;
                lastTime = now;
                for (const {x, y} of flakes) {
                    context.clearRect(Math.floor(x) - edge, Math.floor(y) - edge, edge * 2, edge * 2);
                }
                for (const flake of flakes) {
                    flake.x = (flake.x + (flake.drift * seconds) + width) % width;
                    flake.y += flake.speed * seconds;
                    if (flake.y > height + edge) {
                        flake.y = -edge;
                    }
                    context.beginPath();
                    context.arc(flake.x, flake.y, flake.radius, 0, 2 * Math.PI);
                    context.fill();
                    context.stroke();
                }
            };

            draw();
            timer = window.setInterval(draw, frameInterval);
        };

        motion.addEventListener('change', start);
        document.addEventListener('visibilitychange', start);
        window.addEventListener('resize', start);
        start();
        return () => {
            stop();
            motion.removeEventListener('change', start);
            document.removeEventListener('visibilitychange', start);
            window.removeEventListener('resize', start);
        };
    }, [count]);

    return (
        <canvas
            ref={canvasRef}
            className='Christmas-Snow'
            aria-hidden='true'
        />
    );
}
