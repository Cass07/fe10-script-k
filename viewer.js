// data/*.json을 그대로 보여준다.
const $ = id => document.getElementById(id);
let index = [];
let current = null;

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

function appendHighlighted(parent, text, query) {
    const lower = text.toLowerCase();
    let from = 0;
    for (let at; query && (at = lower.indexOf(query, from)) >= 0; from = at + query.length) {
        parent.append(text.slice(from, at), el('mark', '', text.slice(at, at + query.length)));
    }
    parent.append(text.slice(from));
}

function renderText(line, query) {
    const node = el('div', 'text');
    let from = 0;
    for (const [start, end] of line.ancient || []) {
        appendHighlighted(node, line.text.slice(from, start), query);
        const span = el('span', 'ancient');
        span.title = '고대어';
        appendHighlighted(span, line.text.slice(start, end), query);
        node.append(span);
        from = end;
    }
    appendHighlighted(node, line.text.slice(from), query);
    return node;
}

function renderScene(scene, lines, query) {
    const section = el('section');
    section.id = scene.id;
    const heading = el('h4', '', scene.title);
    if (scene.untranslated) heading.append(el('span', 'badge', '미번역 포함'));
    section.append(heading);
    let previous = null;
    for (const line of lines) {
        const row = el('div', line.name ? 'line' : 'line narration');
        if (line.name) {
            const name = el('div', 'name');
            // 같은 사람이 이어서 말하면 이름은 한 번만
            if (line.name !== previous) appendHighlighted(name, line.name, query);
            row.append(name);
        }
        row.append(renderText(line, query));
        section.append(row);
        previous = line.name;
    }
    return section;
}

function render() {
    const query = $('search').value.trim().toLowerCase();
    const matches = line => !query || line.text.toLowerCase().includes(query) || line.name.toLowerCase().includes(query);
    const body = document.createDocumentFragment();
    const jump = document.createDocumentFragment();
    jump.append(new Option('장면으로 이동', ''));
    let group = null, options = null, count = 0;

    for (const scene of current.scenes) {
        const lines = scene.lines.filter(matches);
        if (!lines.length) continue;
        count += lines.length;
        if (scene.group !== group) {
            group = scene.group;
            body.append(el('h3', '', group));
            options = el('optgroup');
            options.label = group;
            jump.append(options);
        }
        options.append(new Option(scene.title, scene.id));
        body.append(renderScene(scene, lines, query));
    }
    $('scenes').replaceChildren(body);
    $('jump').replaceChildren(jump);
    $('status').textContent = query ? (count ? `검색 결과 ${count}개` : '검색 결과가 없습니다.') : '';
}

async function load(id) {
    const at = Math.max(0, index.findIndex(c => c.id === id));
    const chapter = index[at];
    const response = await fetch(`data/script/${chapter.id}.json`);
    if (!response.ok) throw new Error(response.status);
    const data = await response.json();
    if (location.hash.slice(1) && location.hash.slice(1) !== id) return; // 그사이 다른 장을 고름
    current = data;
    $('chapter').value = chapter.id;
    $('title').textContent = data.title;
    $('prev').disabled = at === 0;
    $('next').disabled = at === index.length - 1;
    $('prev').onclick = () => { location.hash = index[at - 1].id; };
    $('next').onclick = () => { location.hash = index[at + 1].id; };
    $('search').value = '';
    render();
    window.scrollTo(0, 0);
}

const showError = error => {
    console.error(error);
    $('status').textContent = '스크립트를 불러오지 못했습니다. 파일을 직접 열지 말고 웹 서버로 열어 주세요.';
};
const loadFromHash = () => load(location.hash.slice(1)).catch(showError);

function setTheme(dark) {
    if (dark) document.documentElement.dataset.theme = 'dark';
    else delete document.documentElement.dataset.theme;
    $('theme').title = dark ? '라이트 모드로 전환' : '다크 모드로 전환';
    $('theme').setAttribute('aria-label', $('theme').title);
    localStorage.setItem('theme', dark ? 'dark' : 'light');
}
setTheme(document.documentElement.dataset.theme === 'dark');
$('theme').onclick = () => setTheme(document.documentElement.dataset.theme !== 'dark');

async function start() {
    index = await (await fetch('data/index.json')).json();
    const parts = new Map();
    for (const chapter of index) {
        if (!parts.has(chapter.part)) {
            const group = el('optgroup');
            group.label = chapter.part;
            parts.set(chapter.part, group);
            $('chapter').append(group);
        }
        parts.get(chapter.part).append(new Option(chapter.title, chapter.id));
    }
    $('chapter').onchange = e => { location.hash = e.target.value; };
    $('jump').onchange = e => {
        document.getElementById(e.target.value)?.scrollIntoView();
        e.target.value = '';
    };
    let timer;
    $('search').oninput = () => {
        clearTimeout(timer);
        timer = setTimeout(() => current && render(), 150);
    };
    window.addEventListener('hashchange', loadFromHash);
    await loadFromHash();
}
start().catch(showError);
