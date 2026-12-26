// Hero: one set of dots that rearranges between a portrait and Charles's numbers.
{
	const canvas = document.getElementById('stage');
	const ctx = canvas.getContext('2d');
	const caption = document.getElementById('caption');
	const buttons = [...document.querySelectorAll('.picks button')];
	const still = matchMedia('(prefers-reduced-motion: reduce)');
	const P = window.PORTRAIT;

	const shapes = [
		{ caption: caption.textContent },
		{ text: '4 days', caption: 'How long I took to clear security fixes at JPMorgan Chase that are typically scoped at about three months.' },
		{ text: '40%', caption: 'Cut from customer support resolution time by an AI agent I built at Headstarter AI.' },
		{ text: '1,000+', caption: 'People who have used my personal portfolio.' },
		{ text: '$1.8M', caption: 'Added to Prime Day revenue, year over year, in a case study I contributed to at Flywheel Digital.' },
		{ text: '$3,000', caption: 'Grant awarded to my agency, Boost Organic, by the University of Maryland, Shady Grove, business incubator.' },
		{ star: true, caption: 'Boost Organic holds a 5-star review on Google.' },
	];

	const cells = [];
	for (let i = 0; i < P.d.length; i++) {
		const v = parseInt(P.d[i], 36) / 35;
		if (v > 0.06) cells.push([i % P.w, Math.floor(i / P.w), v]);
	}
	const N = cells.length;
	const x = new Float32Array(N), y = new Float32Array(N), r = new Float32Array(N);
	const vx = new Float32Array(N), vy = new Float32Array(N);
	const tx = new Float32Array(N), ty = new Float32Array(N), tr = new Float32Array(N);
	// Each dot gets its own springiness, so shapes flow rather than slide.
	const k = Float32Array.from({ length: N }, () => 0.018 + Math.random() * 0.03);

	let W = 0, H = 0, box, current = 0, frame = 0, visible = true;
	const mouse = { x: -1e4, y: -1e4, power: 0 };

	function layout() {
		const rect = canvas.getBoundingClientRect();
		if (!rect.width || (rect.width === W && rect.height === H)) return;
		const first = !W;
		W = rect.width; H = rect.height;
		const dpr = Math.min(devicePixelRatio || 1, 2);
		canvas.width = W * dpr; canvas.height = H * dpr;
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		const wide = innerWidth > 600;
		box = wide ? { x: W * 0.52, w: W * 0.46, y: 70, h: H - 70 } : { x: 16, w: W - 32, y: 0, h: H };
		aim();
		if (first && !still.matches) {
			for (let i = 0; i < N; i++) { x[i] = Math.random() * W; y[i] = Math.random() * H; r[i] = 1; }
		} else settle();
		run();
	}

	function settle() {
		x.set(tx); y.set(ty); r.set(tr); vx.fill(0); vy.fill(0);
	}

	// Points inside a word or star, on a grid sized so there are about N of them.
	function sample(shape) {
		const w = Math.round(box.w), h = Math.round(box.h);
		const c = document.createElement('canvas');
		c.width = w; c.height = h;
		const g = c.getContext('2d', { willReadFrequently: true });
		g.translate(w / 2, h / 2);
		if (shape.star) {
			const R = Math.min(w, h) * 0.48;
			g.beginPath();
			for (let i = 0; i < 10; i++) {
				const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? R * 0.45 : R;
				g.lineTo(Math.cos(a) * q, Math.sin(a) * q);
			}
			g.fill();
		} else {
			g.font = '900 200px Archivo, Arial, sans-serif';
			g.textAlign = 'center';
			const m = g.measureText(shape.text);
			const tall = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
			const sx = w * 0.98 / m.width;
			g.scale(sx, Math.min(h * 0.8 / tall, sx * 1.9));
			g.fillText(shape.text, 0, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
		}
		const px = g.getImageData(0, 0, w, h).data;
		let area = 0;
		for (let i = 3; i < px.length; i += 4) if (px[i] > 127) area++;
		const step = Math.max(2, Math.sqrt(area / N));
		const pts = [];
		for (let b = step / 2; b < h; b += step)
			for (let a = step / 2; a < w; a += step)
				if (px[(Math.floor(b) * w + Math.floor(a)) * 4 + 3] > 127) pts.push([a, b]);
		return { pts, step };
	}

	function aim() {
		if (current === 0) {
			const s = Math.min(box.w / P.w, box.h / P.h);
			const ox = W - P.w * s, oy = box.y + box.h - P.h * s;
			cells.forEach(([cx, cy, v], i) => {
				tx[i] = ox + (cx + 0.5) * s; ty[i] = oy + (cy + 0.5) * s;
				tr[i] = Math.sqrt(v) * s * 0.6;
			});
			return;
		}
		const { pts, step } = sample(shapes[current]);
		for (let i = pts.length - 1; i > 0; i--) {
			const j = Math.floor(Math.random() * (i + 1));
			[pts[i], pts[j]] = [pts[j], pts[i]];
		}
		for (let i = 0; i < N; i++) {
			const p = pts[i % pts.length];
			tx[i] = box.x + p[0]; ty[i] = box.y + p[1]; tr[i] = step * 0.46;
		}
	}

	function draw() {
		ctx.clearRect(0, 0, W, H);
		ctx.fillStyle = '#15120d';
		ctx.beginPath();
		for (let i = 0; i < N; i++) {
			ctx.moveTo(x[i] + r[i], y[i]);
			ctx.arc(x[i], y[i], r[i], 0, 6.2832);
		}
		ctx.fill();
	}

	function tick() {
		frame = 0;
		let energy = 0;
		const reach = Math.min(120, W * 0.2), reach2 = reach * reach;
		for (let i = 0; i < N; i++) {
			let ax = (tx[i] - x[i]) * k[i], ay = (ty[i] - y[i]) * k[i];
			if (mouse.power) {
				const dx = x[i] - mouse.x, dy = y[i] - mouse.y, d2 = dx * dx + dy * dy;
				if (d2 < reach2) {
					const d = Math.sqrt(d2) || 1, f = (1 - d / reach) * 3.2;
					ax += dx / d * f; ay += dy / d * f;
				}
			}
			vx[i] = (vx[i] + ax) * 0.84; vy[i] = (vy[i] + ay) * 0.84;
			x[i] += vx[i]; y[i] += vy[i];
			r[i] += (tr[i] - r[i]) * 0.08;
			energy += Math.abs(vx[i]) + Math.abs(vy[i]);
		}
		draw();
		if (energy / N > 0.004) run();
		else if (!mouse.power) { settle(); draw(); }
	}

	function run() {
		if (still.matches) { settle(); draw(); return; }
		if (!frame && visible) frame = requestAnimationFrame(tick);
	}

	function show(i) {
		current = i;
		buttons.forEach((b, n) => b.setAttribute('aria-pressed', n === i));
		caption.textContent = shapes[i].caption;
		if (W) { aim(); run(); }
	}

	// Plays through the numbers once, then rests on the portrait. Any choice stops it.
	let tour = 0;
	const stop = () => { clearInterval(tour); tour = 0; };
	const choose = i => { stop(); caption.setAttribute('aria-live', 'polite'); show(i); };
	buttons.forEach((b, i) => b.addEventListener('click', () => choose(i)));

	const hero = canvas.parentElement;
	hero.addEventListener('pointermove', e => {
		const b = canvas.getBoundingClientRect();
		mouse.x = e.clientX - b.left; mouse.y = e.clientY - b.top; mouse.power = 1;
		run();
	});
	const leave = () => { mouse.power = 0; run(); };
	hero.addEventListener('pointerleave', leave);
	hero.addEventListener('pointercancel', leave);
	hero.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') leave(); });
	canvas.addEventListener('click', () => choose((current + 1) % shapes.length));

	new ResizeObserver(layout).observe(canvas);
	new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) run(); }).observe(canvas);
	layout();
	if (document.fonts) document.fonts.load('900 200px Archivo').then(() => { if (current && W) { aim(); run(); } }, () => {});
	if (!still.matches) tour = setInterval(() => {
		if (!visible) return;
		show((current + 1) % shapes.length);
		if (current === 0) stop();
	}, 4500);
}

// Uber driver pay, the same sum as the Python project.
{
	const $ = id => document.getElementById(id);
	const update = () => {
		const hours = +$('hours').value, miles = +$('miles').value;
		$('hoursOut').textContent = hours;
		$('milesOut').textContent = miles;
		$('pay').textContent = '$' + (hours * 25 + miles * 0.2).toFixed(2);
	};
	$('hours').addEventListener('input', update);
	$('miles').addEventListener('input', update);
	update();
}

// Contact form: send without leaving the page.
{
	const form = document.getElementById('contact-form');
	const status = document.getElementById('form-status');
	const button = form.querySelector('button');
	form.addEventListener('submit', async e => {
		e.preventDefault();
		if (['name', 'email', 'message'].some(n => !form.elements[n].value.trim())) {
			status.textContent = 'Please fill out all fields before sending.';
			return;
		}
		button.disabled = true;
		status.textContent = 'Sending…';
		try {
			const res = await fetch(form.action, { method: 'POST', headers: { Accept: 'application/json' }, body: new FormData(form) });
			if (!res.ok) throw new Error(res.status);
			form.reset();
			status.textContent = 'Thanks, your message was sent.';
		} catch {
			status.textContent = 'That didn’t send. Please email cmbakop301@gmail.com instead.';
		}
		button.disabled = false;
	});
}
