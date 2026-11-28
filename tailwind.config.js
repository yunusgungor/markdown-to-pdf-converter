/** @type {import('tailwindcss').Config} */
export default {
    darkMode: 'class',
    content: [
        "./index.html",
        "./components/**/*.{js,ts,jsx,tsx}",
        "./*.{js,ts,jsx,tsx}",
    ],
    theme: {
        extend: {
            // Every colour and face resolves to a token declared in tokens.css,
            // so the system lives in one place and dark mode is a token swap.
            colors: {
                paper: 'var(--color-paper)',
                'paper-2': 'var(--color-paper-2)',
                'paper-3': 'var(--color-paper-3)',
                plate: 'var(--color-plate)',
                ink: 'var(--color-ink)',
                'ink-2': 'var(--color-ink-2)',
                muted: 'var(--color-muted)',
                rule: 'var(--color-line)',
                line: 'var(--color-line)',
                'line-strong': 'var(--color-line-strong)',
                accent: 'var(--color-accent)',
                'accent-soft': 'var(--color-accent-soft)',
                'accent-ink': 'var(--color-accent-ink)',
                inverse: 'var(--color-inverse)',
                danger: 'var(--color-error)',
            },
            fontFamily: {
                sans: ['var(--font-body)'],
                display: ['var(--font-display)'],
                mono: ['var(--font-outlier)'],
            },
            borderRadius: {
                control: 'var(--radius-control)',
                card: 'var(--radius-card)',
                panel: 'var(--radius-panel)',
                pill: 'var(--radius-pill)',
            },
            boxShadow: {
                e1: 'var(--shadow-1)',
                e2: 'var(--shadow-2)',
                e3: 'var(--shadow-3)',
                sheet: 'var(--shadow-sheet)',
            },
        },
    },
    plugins: [],
}
