(function () {
    const canvas = document.getElementById('neural-matrix-canvas');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const container = document.getElementById('landingPage');

    let width = 0;
    let height = 0;
    let particles = [];
    let connections = [];
    const maxParticles = 180;
    const connectionDist = 130;
    let mouse = { x: null, y: null, active: false };

    // Synapse Pulses / Data packets
    let packets = [];

    class Particle {
        constructor() {
            this.reset();
        }

        reset() {
            this.x = Math.random() * width;
            this.y = Math.random() * height;
            this.vx = (Math.random() - 0.5) * 1.5;
            this.vy = (Math.random() - 0.5) * 1.5;
            this.radius = Math.random() * 3 + 2.5;
            this.baseAlpha = Math.random() * 0.45 + 0.35;
            this.alpha = this.baseAlpha;
            this.pulseTimer = Math.random() * Math.PI;
        }

        update() {
            this.x += this.vx;
            this.y += this.vy;

            // Bounce on boundaries
            if (this.x < 0 || this.x > width) this.vx *= -1;
            if (this.y < 0 || this.y > height) this.vy *= -1;

            // Ambient pulse
            this.pulseTimer += 0.01;
            this.alpha = this.baseAlpha + Math.sin(this.pulseTimer) * 0.05;

            // Interactive pulse near mouse
            if (mouse.x !== null && mouse.y !== null) {
                const dx = this.x - mouse.x;
                const dy = this.y - mouse.y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                if (dist < 120) {
                    const factor = 1 - dist / 120;
                    this.alpha += factor * 0.4;
                    this.radius = (Math.random() * 2 + 1.5) * (1 + factor * 0.5);
                }
            }
        }

        draw() {
            // Visible brand navy nodes
            ctx.fillStyle = `rgba(30, 58, 138, ${this.alpha * 0.7})`;
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
            ctx.fill();

            // Glow core for active nodes
            if (this.alpha > 0.4) {
                ctx.fillStyle = `rgba(30, 58, 138, ${this.alpha * 0.45})`;
                ctx.beginPath();
                ctx.arc(this.x, this.y, this.radius * 2, 0, Math.PI * 2);
                ctx.fill();
            }
        }
    }

    class Packet {
        constructor(from, to, speed = 1.2) {
            this.from = from;
            this.to = to;
            this.progress = 0;
            this.speed = speed;
        }

        update() {
            this.progress += this.speed;
            return this.progress >= 100;
        }

        draw() {
            const pct = this.progress / 100;
            const x = this.from.x + (this.to.x - this.from.x) * pct;
            const y = this.from.y + (this.to.y - this.from.y) * pct;

            ctx.fillStyle = 'rgba(30, 58, 138, 0.7)';
            ctx.beginPath();
            ctx.arc(x, y, 2.5, 0, Math.PI * 2);
            ctx.fill();

            // Tiny trailing glow
            ctx.fillStyle = 'rgba(30, 58, 138, 0.3)';
            ctx.beginPath();
            ctx.arc(x, y, 5, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    function resize() {
        if (!container) return;
        width = container.offsetWidth;
        height = container.offsetHeight;
        canvas.width = width;
        canvas.height = height;

        // Re-generate if empty or screen size changes drastically
        if (particles.length === 0) {
            for (let i = 0; i < maxParticles; i++) {
                particles.push(new Particle());
            }
        }
    }

    function handleMouseMove(e) {
        const rect = container.getBoundingClientRect();
        mouse.x = e.clientX - rect.left;
        mouse.y = e.clientY - rect.top;
        mouse.active = true;

        // Randomly trigger synapses packet sending along closest particles
        if (Math.random() < 0.12 && particles.length > 0) {
            triggerSynapsePacket();
        }
    }

    function handleMouseLeave() {
        mouse.x = null;
        mouse.y = null;
        mouse.active = false;
    }

    function triggerSynapsePacket() {
        // Find a particle near the mouse
        if (mouse.x === null) return;
        let candidates = [];
        for (let i = 0; i < particles.length; i++) {
            const p = particles[i];
            const dx = p.x - mouse.x;
            const dy = p.y - mouse.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < 150) {
                candidates.push(p);
            }
        }

        if (candidates.length < 2) return;

        // Pick one near mouse, and a neighbor
        const from = candidates[Math.floor(Math.random() * candidates.length)];
        let neighbors = [];
        for (let i = 0; i < particles.length; i++) {
            const p = particles[i];
            if (p === from) continue;
            const dx = p.x - from.x;
            const dy = p.y - from.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < connectionDist) {
                neighbors.push(p);
            }
        }

        if (neighbors.length > 0) {
            const to = neighbors[Math.floor(Math.random() * neighbors.length)];
            // Make sure we don't spam too many packets
            if (packets.length < 25) {
                packets.push(new Packet(from, to, Math.random() * 1.5 + 1));
            }
        }
    }

    function drawConnections() {
        for (let i = 0; i < particles.length; i++) {
            const pi = particles[i];
            for (let j = i + 1; j < particles.length; j++) {
                const pj = particles[j];
                const dx = pi.x - pj.x;
                const dy = pi.y - pj.y;
                const dist = Math.sqrt(dx * dx + dy * dy);

                if (dist < connectionDist) {
                    let alpha = (1 - dist / connectionDist) * 0.15;

                    // Light up connecting line if mouse is close to both particles
                    if (mouse.active && mouse.x !== null) {
                        const mDistI = Math.sqrt((pi.x - mouse.x) ** 2 + (pi.y - mouse.y) ** 2);
                        const mDistJ = Math.sqrt((pj.x - mouse.x) ** 2 + (pj.y - mouse.y) ** 2);
                        if (mDistI < 120 || mDistJ < 120) {
                            alpha += 0.2;
                        }
                    }

                    // Use slightly more visible navy for connections to preserve light-mode legibility
                    ctx.strokeStyle = `rgba(30, 58, 138, ${alpha * 3})`;
                    ctx.lineWidth = 1.1;
                    ctx.beginPath();
                    ctx.moveTo(pi.x, pi.y);
                    ctx.lineTo(pj.x, pj.y);
                    ctx.stroke();
                }
            }
        }
    }

    function animate() {
        ctx.clearRect(0, 0, width, height);

        // Update and draw particles
        for (let i = 0; i < particles.length; i++) {
            particles[i].update();
            particles[i].draw();
        }

        // Draw connecting networks
        drawConnections();

        // Update and draw data packets
        for (let i = packets.length - 1; i >= 0; i--) {
            const finished = packets[i].update();
            if (finished) {
                packets.splice(i, 1);
            } else {
                packets[i].draw();
            }
        }

        requestAnimationFrame(animate);
    }

    // Initialize
    window.addEventListener('resize', resize);
    container.addEventListener('mousemove', handleMouseMove);
    container.addEventListener('mouseleave', handleMouseLeave);
    window.addEventListener('mouseleave', handleMouseLeave);

    resize();
    animate();
})();
