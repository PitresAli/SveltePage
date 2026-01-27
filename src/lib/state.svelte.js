const availableEclipses = [
    "/images/NewFrontPage/Ellipse_cropped.png",
    "/images/eclipses/Test_cropped.png",
    "/images/eclipses/Test2_cropped.png",
    "/images/eclipses/Test3_cropped.png",
];

const cornerThemes = [
    {
        filter: "none",
        opacity: 1,
        maskStop: "90%",
        glowColor: "rgba(255, 255, 255, 0.4)",
        glowSize: 250,
    }, // Original
    {
        filter: "saturate(0)",
        opacity: 0.8,
        maskStop: "50%",
        glowColor: "rgba(255, 255, 255, 0.4)",
        glowSize: 250,
    }, // Monochrome
    {
        filter: "hue-rotate(-10deg) saturate(2)",
        opacity: 1,
        maskStop: "85%",
        glowColor: "rgba(255, 105, 180, 0.25)",
        glowSize: 150,
    }, // Vivid Pink
    {
        filter: "hue-rotate(210deg) saturate(1.5)",
        opacity: 1,
        maskStop: "50%",
        glowColor: "rgba(0, 119, 255, 0.5)",
        glowSize: 250,
    }, // Blue
];

let currentIndex = $state(0);

export const eclipseState = {
    get src() {
        return availableEclipses[currentIndex];
    },
    get theme() {
        return cornerThemes[currentIndex];
    },
    randomize() {
        if (availableEclipses.length <= 1) return;
        let newIndex;
        do {
            newIndex = Math.floor(Math.random() * availableEclipses.length);
        } while (newIndex === currentIndex);
        currentIndex = newIndex;
    }
};
