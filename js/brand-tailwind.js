// Bog'Bon brend palitrasi — barcha mijoz sahifalari uchun umumiy Tailwind sozlamasi.
// Ranglar brend-gayddan olingan; Tailwind'ning sky/emerald/slate nomlari brend ranglariga bog'langan.
tailwind.config = {
    theme: {
        extend: {
            fontFamily: {
                sans: ['Montserrat', 'Arial', 'sans-serif'],
                display: ['Loos Wide', 'Montserrat', 'Arial', 'sans-serif']
            },
            colors: {
                brand: {
                    orange: '#FF6800', light: '#FF8F29', cream: '#F2E9DB', paper: '#FBF7F0',
                    brown: '#402022', taupe: '#746767', green: '#00774A', forest: '#144835'
                },
                slate: {
                    50: '#FBF7F0', 100: '#F6EFE3', 200: '#EADFCD', 300: '#DCCFBA', 400: '#A39A97',
                    500: '#746767', 600: '#5F4E4E', 700: '#5A3E3F', 800: '#4A2A2C', 900: '#402022', 950: '#2B1416'
                },
                sky: {
                    50: '#FBF7F0', 100: '#F2E9DB', 200: '#EADFCD', 300: '#B6E4E5', 400: '#59C0D1',
                    500: '#004762', 600: '#003A51', 700: '#004762', 800: '#5A3E3F', 900: '#402022', 950: '#402022'
                },
                cyan: { 50: '#FBF7F0', 100: '#E3F4F6', 500: '#59C0D1' },
                blue: { 50: '#E3F4F6', 100: '#E3F4F6', 200: '#B6E4E5', 500: '#59C0D1', 600: '#004762', 700: '#004762' },
                teal: { 50: '#E6F4EA', 500: '#00774A', 600: '#00774A', 700: '#00774A' },
                emerald: {
                    50: '#EEF7F0', 100: '#E6F4EA', 200: '#B9E4C5', 300: '#88D49E', 400: '#88D49E',
                    500: '#00774A', 600: '#00774A', 700: '#00774A', 800: '#144835', 900: '#144835', 950: '#0E3527'
                },
                orange: {
                    50: '#FFF1E3', 100: '#FFE3C8', 200: '#FFD0A3', 400: '#FF8F29',
                    500: '#FF8F29', 600: '#FF6800', 700: '#FF6800'
                }
            }
        }
    }
};
