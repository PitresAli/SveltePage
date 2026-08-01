import defaultValues from './cloudConfig.json';

function createCloudSettings() {
    let values = $state({ ...defaultValues });

    // Save to localStorage whenever values change
    $effect.root(() => {
        $effect(() => {
            // Read all properties to track dependencies
            const snap = { ...values };
            if (typeof window !== "undefined") {
                localStorage.setItem('cloudSettings', JSON.stringify(snap));
            }
        });
        return () => {};
    });

    // Load from localStorage on init
    if (typeof window !== "undefined") {
        const saved = localStorage.getItem('cloudSettings');
        if (saved) {
            try {
                const parsed = JSON.parse(saved);
                for (const key in parsed) {
                    if (key in values) {
                        values[key] = parsed[key];
                    }
                }
            } catch (e) {
                console.error("Failed to parse saved cloudSettings", e);
            }
        }
    }

    return {
        get values() { return values; },
        reset() {
            for (const key in defaultValues) {
                values[key] = defaultValues[key];
            }
        }
    };
}

export const cloudSettings = createCloudSettings();
