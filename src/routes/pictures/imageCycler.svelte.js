
// Rune-based state for image cycling
export class ImageCycler {
    photos = $state([]);
    currentIndex = $state(0);

    // The five active images for the 5 spheres
    // Thus activeIndices always has length 5.
    activeIndices = $state([0, 1, 2, 3, 4]);

    isPaused = $state(false);
    interval = null;

    constructor(photos) {
        this.photos = photos;
        this.currentIndex = 0;
        this.updateActiveIndices();
    }

    updateActiveIndices() {
        const len = this.photos.length;
        if (len === 0) return;

        const getWrapped = (i) => {
            return ((i % len) + len) % len;
        };

        // Flow images through the 5 spheres
        this.activeIndices = [
            getWrapped(this.currentIndex),
            getWrapped(this.currentIndex - 1),
            getWrapped(this.currentIndex - 2),
            getWrapped(this.currentIndex - 3),
            getWrapped(this.currentIndex - 4)
        ];
    }

    start() {
        if (this.interval) clearInterval(this.interval);
        this.interval = setInterval(() => {
            if (!this.isPaused) {
                this.next();
            }
        }, 5000);
    }

    stop() {
        if (this.interval) clearInterval(this.interval);
    }

    pause() {
        this.isPaused = true;
    }

    resume() {
        this.isPaused = false;
    }

    next() {
        this.currentIndex++;
        this.updateActiveIndices();
    }

    prev() {
        this.currentIndex--;
        this.updateActiveIndices();
    }

    // Manual control
    scroll(direction) {
        // "when using the scroll wheel inside a sphere its going to move the loop by a picture"
        if (direction > 0) this.next();
        else this.prev();

        // Reset timer on manual interaction
        this.start();
    }

    get currentImages() {
        return this.activeIndices.map(i => this.photos[i]);
    }
}
