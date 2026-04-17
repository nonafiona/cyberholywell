"use strict";

const blessings = [
    { gaeilge: "Go n-éirí an bóthar leat", english: "May the road rise to meet you" },
    { gaeilge: "Nár laga Dia thú", english: "May God not weaken you" },
    { gaeilge: "Go mbeannaí Dia dhuit", english: "May God bless you" },
    { gaeilge: "Sláinte agus saol agat", english: "Health and life to you" },
    { gaeilge: "Go gcuire Dia an t-ádh ort", english: "May God put luck on you" },
    { gaeilge: "Rath Dé ort", english: "The grace of God on you" },
    { gaeilge: "Go dté tú slán", english: "May you go safely" },
    { gaeilge: "Go soirbhí Dia dhuit", english: "May God give you prosperity" },
    { gaeilge: "Bail ó Dhia ort", english: "The blessing of God on you" },
    { gaeilge: "Go raibh míle maith agat", english: "A thousand good things to you" },
    { gaeilge: "Fán fada ort", english: "Long may you be led astray" },
    { gaeilge: "Go mbeire muid beo ar an am seo arís", english: "May we be alive at this time again" },
];

const curses = [
    { gaeilge: "Go ithe an cat thú", english: "May the cat eat you" },
    { gaeilge: "Droch áird chugat", english: "Bad luck to you" },
    { gaeilge: "Go dtuitfeadh an tigh ort", english: "May the house fall on you" },
    { gaeilge: "Loscadh is dó ort", english: "Burning and scorching on you" },
    { gaeilge: "Go mbrise an diabhal do dhá chois", english: "May the devil break your two legs" },
    { gaeilge: "Imeacht gan teacht ort", english: "May you leave without returning" },
    { gaeilge: "Marbhfháisc ort", english: "A death shroud on you" },
    { gaeilge: "Mallacht Dé ort", english: "The curse of God on you" },
    { gaeilge: "Go n-ithe an sionnach thú", english: "May the fox eat you" },
    { gaeilge: "Titim gan éirí ort", english: "May you fall without rising" },
    { gaeilge: "Dóite agus loiscithe ort", english: "Burnt and scorched on you" },
    { gaeilge: "Go stróice an diabhal thú", english: "May the devil tear you apart" },
];

function pickRandom(list) {
    return list[Math.floor(Math.random() * list.length)];
}

function setText(containerId, item) {
    const container = document.getElementById(containerId);
    container.querySelector(".gaeilge").textContent = item.gaeilge;
    container.querySelector(".english").textContent = item.english;
}

document.addEventListener("DOMContentLoaded", () => {
    setText("blessing-text", pickRandom(blessings));
    setText("curse-text", pickRandom(curses));

    setInterval(() => {
        setText("blessing-text", pickRandom(blessings));
        setText("curse-text",    pickRandom(curses));
    }, 3800);

    initShader();
});

function initShader() {
    const canvas = document.getElementById("shader-canvas");
    const gl = canvas.getContext("webgl");
    if (!gl) return;

    function resize() {
        canvas.width = canvas.offsetWidth;
        canvas.height = canvas.offsetHeight;
        gl.viewport(0, 0, canvas.width, canvas.height);
    }
    resize();
    window.addEventListener("resize", resize);

    const vertSrc = `
        attribute vec2 a_position;
        void main() {
            gl_Position = vec4(a_position, 0.0, 1.0);
        }
    `;

    const fragSrc = `
        precision mediump float;
        uniform float u_time;
        uniform vec2 u_resolution;

        vec2 hash(vec2 p) {
            p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
            return -1.0 + 2.0 * fract(sin(p) * 43758.5453123);
        }

        float noise(vec2 p) {
            vec2 i = floor(p);
            vec2 f = fract(p);
            vec2 u = f * f * (3.0 - 2.0 * f);
            return mix(
                mix(dot(hash(i),             f),
                    dot(hash(i + vec2(1,0)), f - vec2(1,0)), u.x),
                mix(dot(hash(i + vec2(0,1)), f - vec2(0,1)),
                    dot(hash(i + vec2(1,1)), f - vec2(1,1)), u.x),
                u.y
            );
        }

        float fbm(vec2 p) {
            float v = 0.0;
            float a = 0.5;
            for (int i = 0; i < 8; i++) {
                v += a * noise(p);
                p = p * 2.1 + vec2(1.7, 9.2);
                a *= 0.5;
            }
            return v * 0.5 + 0.5;
        }

        // Caustic shimmer via iterated domain inversion
        float caustic(vec2 p, float t) {
            p += vec2(sin(t * 0.4) * 0.3, cos(t * 0.35) * 0.3);
            float c = 0.0;
            for (int i = 0; i < 4; i++) {
                p = abs(p) / max(dot(p, p), 0.001) * 1.4 - 1.0;
                c += abs(sin(length(p) * 5.0 - t * 2.5 + float(i) * 0.8));
            }
            return pow(clamp(1.0 - c / 4.0, 0.0, 1.0), 3.0);
        }

        void main() {
            vec2 uv = gl_FragCoord.xy / u_resolution;
            float t  = u_time * 0.12;  // depth scroll speed
            float wt = u_time * 1.8;   // water speed

            vec2 leftC  = vec2(0.25, 0.5);
            vec2 rightC = vec2(0.75, 0.5);
            float isRight = step(0.5, uv.x);
            vec2 center = mix(leftC, rightC, isRight);

            vec2 d = uv - center;
            d.x *= 2.0;
            float r = length(d);
            float angle = atan(d.y, d.x);

            // ── Depth / well vignette ──────────────────────────────
            float logR = log(r + 0.02);
            vec2 wellUV = vec2(logR * 2.5 + t * 1.8, angle / 3.14159);
            float wallNoise = fbm(wellUV * 1.8) * 0.6 + fbm(wellUV * 3.5 + vec2(0.7, 1.4)) * 0.4;
            float vignette  = smoothstep(0.12, 0.52, r);
            float depthAlpha = clamp(vignette * 0.88 + wallNoise * vignette * 0.18, 0.0, 0.92);

            // ── Water surface over orb ─────────────────────────────
            // Mask: strong at orb center, gone at edges
            float orbMask = smoothstep(0.44, 0.0, r);

            // Triple domain warp — destroys fine detail, creates heavy smearing
            vec2 wUV0 = d * 3.0;
            vec2 warp1 = vec2(
                fbm(wUV0 * 0.8 + vec2(wt * 0.09, 0.0)),
                fbm(wUV0 * 0.8 + vec2(0.0, wt * 0.08))
            ) * 2.0 - 1.0;
            vec2 wUV1 = wUV0 + warp1 * 2.8;
            vec2 warp2 = vec2(
                fbm(wUV1 * 0.6 + vec2(wt * 0.07, 1.3)),
                fbm(wUV1 * 0.6 + vec2(2.1, wt * 0.06))
            ) * 2.0 - 1.0;
            vec2 wUV2 = wUV1 + warp2 * 2.2;
            vec2 warp3 = vec2(
                fbm(wUV2 * 0.5 + vec2(wt * 0.05, 3.7)),
                fbm(wUV2 * 0.5 + vec2(4.2, wt * 0.04))
            ) * 2.0 - 1.0;
            vec2 wUV = wUV2 + warp3 * 1.8;

            // Low-frequency ripples only — high freq destroyed by warping
            float ripple = 0.0;
            ripple += sin(wUV.x * 2.5 + wt * 0.9) * sin(wUV.y * 2.0 + wt * 0.7) * 0.35;
            ripple += sin(length(wUV) * 4.0 - wt * 2.0)                           * 0.35;
            ripple += sin(wUV.x * 1.5 + wUV.y * 2.5 + wt * 0.5)                  * 0.30;
            ripple = ripple * 0.5 + 0.5;

            // Caustics — lower freq for less detail
            float caust = caustic(wUV * 0.3, wt * 0.4);

            // Deeply warped chop
            vec2 chopUV = wUV * 1.4 + vec2(wt * 0.06, -wt * 0.05);
            vec2 cw1 = vec2(fbm(chopUV), fbm(chopUV + vec2(3.1, 1.7)));
            vec2 cw2 = vec2(fbm(chopUV + cw1 * 2.5), fbm(chopUV + cw1 * 2.5 + vec2(5.2, 2.3)));
            float chop = fbm(chopUV + cw2 * 3.0);

            // Slow massive wash layers
            float wash = fbm(wUV * 0.4 + vec2(wt * 0.03, wt * 0.02));
            wash = fbm(wUV * 0.3 + vec2(wash * 3.5, wt * 0.04));
            float wash2 = fbm(wUV * 0.25 - vec2(wt * 0.025, wt * 0.03) + wash * 2.0);

            // Deep slow base
            float deep = fbm(wUV * 0.2 + vec2(wt * 0.015, -wt * 0.02));
            deep = fbm(wUV * 0.15 + deep * 4.0);

            // Combine — low ripple detail, heavy noise/wash
            float waterSurface = ripple * 0.15 + caust * 0.15 + chop * 0.28 + wash * 0.20 + wash2 * 0.14 + deep * 0.08;
            waterSurface = smoothstep(0.15, 0.98, waterSurface);

            // Panel colours
            vec3 leftColor  = vec3(0.871, 0.976, 0.886);
            vec3 rightColor = vec3(0.969, 0.816, 0.953);
            vec3 waterColor = mix(leftColor, rightColor, isRight);

            // ── Composite ─────────────────────────────────────────
            float waterAlpha = waterSurface * orbMask * 0.42;
            float edgeDark   = depthAlpha   * (1.0 - orbMask * 0.75);

            vec3 outColor = waterColor * waterSurface * orbMask;
            float outAlpha = waterAlpha + edgeDark;

            gl_FragColor = vec4(outColor, outAlpha);
        }
    `;

    function compileShader(type, src) {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
            console.error(gl.getShaderInfoLog(s));
        }
        return s;
    }

    const program = gl.createProgram();
    gl.attachShader(program, compileShader(gl.VERTEX_SHADER, vertSrc));
    gl.attachShader(program, compileShader(gl.FRAGMENT_SHADER, fragSrc));
    gl.linkProgram(program);
    gl.useProgram(program);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);

    const posLoc = gl.getAttribLocation(program, "a_position");
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const timeLoc = gl.getUniformLocation(program, "u_time");
    const resLoc  = gl.getUniformLocation(program, "u_resolution");

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    const startTime = performance.now();

    function render() {
        gl.uniform1f(timeLoc, (performance.now() - startTime) / 1000);
        gl.uniform2f(resLoc, canvas.width, canvas.height);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        requestAnimationFrame(render);
    }

    render();
}
