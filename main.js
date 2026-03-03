const vsSource = `
    attribute vec2 a_position;
    uniform vec2 u_resolution;
    void main() {
        vec2 zeroToOne = a_position / u_resolution;
        vec2 zeroToTwo = zeroToOne * 2.0;
        vec2 clipSpace = zeroToTwo - 1.0;
        gl_Position = vec4(clipSpace * vec2(1, -1), 0, 1);
        gl_PointSize = 5.0;
    }
`;

const fsSource = `
    precision mediump float;
    uniform vec4 u_color;
    void main() {
        gl_FragColor = u_color;
    }
`;

const canvas = document.getElementById('glCanvas');
const gl = canvas.getContext('webgl');

if (!gl) {
    alert('WebGL не підтримується вашим браузером!');
}

let currentMode = 'point';
let currentColor = [0, 0, 0, 1];
let bgColor = [1, 1, 1, 1];

let objects = []; 

let tempPoint = null; 

function createShader(gl, type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        console.error('Помилка компіляції шейдера:', gl.getShaderInfoLog(shader));
        gl.deleteShader(shader);
        return null;
    }
    return shader;
}

const vertexShader = createShader(gl, gl.VERTEX_SHADER, vsSource);
const fragmentShader = createShader(gl, gl.FRAGMENT_SHADER, fsSource);

const program = gl.createProgram();
gl.attachShader(program, vertexShader);
gl.attachShader(program, fragmentShader);
gl.linkProgram(program);

if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error('Помилка лінкування програми:', gl.getProgramInfoLog(program));
}

gl.useProgram(program);

const positionLoc = gl.getAttribLocation(program, "a_position");
const resLoc = gl.getUniformLocation(program, "u_resolution");
const colorLoc = gl.getUniformLocation(program, "u_color");
const buffer = gl.createBuffer();

gl.uniform2f(resLoc, canvas.width, canvas.height);

canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (currentMode === 'point') {
        objects.push({
            type: 'point',
            coords: [x, y],
            color: [...currentColor]
        });
    } else if (currentMode === 'tri') {
        if (!tempPoint) {
            tempPoint = { coords: [], color: [...currentColor] };
        }
        tempPoint.coords.push(x, y);
        
        if (tempPoint.coords.length === 6) { 
            objects.push({
                type: 'triangle',
                coords: tempPoint.coords,
                color: tempPoint.color
            });
            tempPoint = null;
        }
    } else if (currentMode === 'circle') {
        if (!tempPoint) {
            tempPoint = { center: [x, y], color: [...currentColor] };
            objects.push({
                type: 'point',
                coords: [x, y],
                color: [...currentColor],
                isTemporary: true 
            });
        } else {
            const tempIndex = objects.findIndex(obj => obj.isTemporary);
            if (tempIndex !== -1) {
                objects.splice(tempIndex, 1);
            }
            
            const vertices = createCircle(tempPoint.center[0], tempPoint.center[1], x, y);
            objects.push({
                type: 'circle',
                coords: vertices,
                color: tempPoint.color
            });
            tempPoint = null;
        }
    }
    render();
});

function createCircle(cx, cy, px, py) {
    const radius = Math.sqrt(Math.pow(px - cx, 2) + Math.pow(py - cy, 2));
    const vertices = [cx, cy];
    const segments = 64;
    
    for (let i = 0; i <= segments; i++) {
        const angle = (i * 2 * Math.PI) / segments;
        vertices.push(
            cx + radius * Math.cos(angle), 
            cy + radius * Math.sin(angle)
        );
    }
    return vertices;
}

function render() {
    gl.clearColor(bgColor[0], bgColor[1], bgColor[2], bgColor[3]);
    gl.clear(gl.COLOR_BUFFER_BIT);
    
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.enableVertexAttribArray(positionLoc);
    gl.vertexAttribPointer(positionLoc, 2, gl.FLOAT, false, 0, 0);

    objects.forEach(obj => {
        gl.uniform4fv(colorLoc, obj.color);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(obj.coords), gl.STATIC_DRAW);
        
        if (obj.type === 'point') {
            gl.drawArrays(gl.POINTS, 0, obj.coords.length / 2);
        } else if (obj.type === 'triangle') {
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        } else if (obj.type === 'circle') {
            gl.drawArrays(gl.TRIANGLE_FAN, 0, obj.coords.length / 2);
        }
    });
}

document.getElementById('clearBtn').addEventListener('click', () => {
    objects = [];
    tempPoint = null;
    render();
});

document.getElementById('colorPicker').addEventListener('input', (e) => {
    const hex = e.target.value;
    currentColor = [
        parseInt(hex.slice(1, 3), 16) / 255, 
        parseInt(hex.slice(3, 5), 16) / 255, 
        parseInt(hex.slice(5, 7), 16) / 255, 
        1
    ];
});

document.getElementById('bgColorPicker').addEventListener('input', (e) => {
    const hex = e.target.value;
    bgColor = [
        parseInt(hex.slice(1, 3), 16) / 255, 
        parseInt(hex.slice(3, 5), 16) / 255, 
        parseInt(hex.slice(5, 7), 16) / 255, 
        1
    ];
    render();
});

document.getElementById('pointMode').addEventListener('click', () => {
    currentMode = 'point';
    tempPoint = null;
    document.getElementById('status').textContent = 'Поточний режим: Точки';
});

document.getElementById('triMode').addEventListener('click', () => {
    currentMode = 'tri';
    tempPoint = null;
    document.getElementById('status').textContent = 'Поточний режим: Трикутник';
});

document.getElementById('circleMode').addEventListener('click', () => {
    currentMode = 'circle';
    tempPoint = null;
    document.getElementById('status').textContent = 'Поточний режим: Коло';
});

render();