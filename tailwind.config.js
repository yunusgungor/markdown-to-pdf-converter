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
            // so the theme lives in one place and dark mode is a token swap.
            colors: {
                paper: 'var(--color-paper)',
                'paper-2': 'var(--color-paper-2)',
                'paper-3': 'var(--color-paper-3)',
                plate: 'var(--color-plate)',
                ink: 'var(--color-ink)',
                'ink-2': 'var(--color-ink-2)',
                muted: 'var(--color-muted)',
                rule: 'var(--color-rule)',
                accent: 'var(--color-accent)',
                'accent-soft': 'var(--color-accent-soft)',
                'accent-ink': 'var(--color-accent-ink)',
                danger: 'var(--color-error)',
            },
            fontFamily: {
                sans: ['var(--font-body)'],
                display: ['var(--font-display)'],
                mono: ['var(--font-outlier)'],
            },
            borderRadius: {
                none: '0',
            },
        },
    },
    plugins: [],
}
