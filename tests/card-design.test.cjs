const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'..','app.js'),'utf8'),css=fs.readFileSync(path.join(__dirname,'..','styles.css'),'utf8'),html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'),design=fs.readFileSync(path.join(__dirname,'..','DESIGN.md'),'utf8');
const context=vm.createContext({});vm.runInNewContext(source.slice(source.indexOf('const cardPalette='),source.indexOf('const rows=')),context);const key=context.cardColorKey;
test('card colors respect explicit settings, rule colors and semantic defaults',()=>{
 const node={id:'A1o',t:'Удовлетворено',k:'lime'};assert.equal(key(node),'green');assert.equal(key(node,{}, {A1o:{color:'purple'}}),'purple');
 assert.equal(key(node,{A1o:'red'},{A1o:{color:'purple'}}),'red');assert.equal(key(node,{A1o:'invalid'},{A1o:{color:'invalid'}}),'green');
 assert.equal(key({id:'A1n',t:'Отказ',k:'red'}),'red');assert.equal(key({id:'U5',t:'Анализ отказа',k:'amber'}),'yellow');
 assert.equal(key({id:'A1c',t:'На рассмотрении в суде',k:'cyan'}),'gray');assert.equal(key({id:'A',t:'Судебный акт вынесен'}),'blue');
});
test('theme switch persists and both themes use the new Atelier material palette',()=>{
 assert.match(html,/id="themeToggle"/);assert.match(source,/function syncThemeButton\(\)/);assert.match(source,/prefs\.theme=prefs\.theme==='dark'\?'light':'dark'/);
 assert.match(source,/document\.body\.dataset\.theme=theme/);assert.match(css,/--bg:#151613/);assert.match(css,/--bg:#e8e9e3/);
 assert.match(css,/--card:#252620/);assert.match(css,/--card:#f2f3ed/);assert.match(css,/\.theme-toggle/);
});
test('three legal pathways have labeled, non-interactive section framing',()=>{
 assert.match(source,/function addBranchZones\(\)/);assert.match(source,/addDirectionMarkers\(\);addBranchZones\(\)/);
 for(const label of ['01  \/  СУДЕБНЫЙ АКТ','02  \/  БЕЗ СУДЕБНОГО АКТА','03  \/  НОТАРИАЛЬНАЯ НАДПИСЬ'])assert.ok(source.includes(label));
 assert.match(css,/\.branch-zone\.zone-a/);assert.match(css,/\.branch-zone\.zone-b/);assert.match(css,/\.branch-zone\.zone-c/);assert.match(css,/\.branch-zone-rule/);
 assert.match(source,/setAttribute\('aria-hidden','true'\)/);
});
test('cards have a consistent instrument-like hierarchy and no left color stripe',()=>{
 assert.match(source,/class="node-head"/);assert.match(source,/class="node-kind"/);assert.match(source,/class="node-bottom"/);
 assert.match(css,/\.node\{[^}]*width:316px;height:160px/s);assert.match(css,/\.node:before,\.node\[data-card-color\]:before\{[^}]*left:14px;right:14px;top:0/s);
 assert.match(css,/\.node \.node-name,\.node\[data-card-color\] \.node-name/);assert.match(css,/\.node \.count,\.node\[data-card-color\] \.count/);assert.match(css,/\.node\.draft-node/);
});
test('focus retains context and keeps the selected route distinct',()=>{
 assert.match(css,/\.node\.dim\{opacity:\.76\}/);assert.match(css,/\.spotlight-active \.node\.spot-muted\{opacity:\.72!important/);
 assert.match(css,/\.spotlight-active \.node\.spot-neighbor\{opacity:1!important/);assert.match(css,/\.spotlight-active \.base-edge\.spot-muted[^}]*opacity:\.3!important/);
 assert.match(css,/\.spotlight-active \.base-edge\.spot-link/);
});
test('connections have separate semantic styles and restrained motion',()=>{
 assert.match(css,/\.base-edge\.spine-edge/);assert.match(css,/\.base-edge\.extra-edge/);assert.match(css,/\.base-edge\.return-edge/);
 assert.match(css,/\.signal-trail/);assert.match(source,/var\(--edge-in\)/);assert.match(source,/var\(--edge-out\)/);assert.match(css,/prefers-reduced-motion:reduce/);
});
test('design docs describe cinematic craft without borrowing the example subject',()=>{
 assert.match(design,/Atelier/);assert.match(design,/cinematic/);assert.match(design,/No space\/cosmic imagery/);assert.match(html,/V4\.21\.0/);
});
