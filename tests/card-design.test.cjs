const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'..','app.js'),'utf8'),css=fs.readFileSync(path.join(__dirname,'..','styles.css'),'utf8'),html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const context=vm.createContext({});
vm.runInContext(source.slice(source.indexOf('const cardPalette='),source.indexOf('const rows=')),context);
const key=context.cardColorKey;
test('card color uses explicit settings before active rule color and semantic defaults',()=>{
 const node={id:'A1o',t:'Удовлетворено',k:'lime'};
 assert.equal(key(node),'green');
 assert.equal(key(node,{}, {A1o:{color:'purple'}}),'purple');
 assert.equal(key(node,{A1o:'red'},{A1o:{color:'purple'}}),'red');
 assert.equal(key(node,{A1o:'invalid'},{A1o:{color:'invalid'}}),'green');
 assert.equal(key({id:'A1n',t:'Отказ',k:'red'}),'red');
 assert.equal(key({id:'U5',t:'Анализ отказа',k:'amber'}),'yellow');
 assert.equal(key({id:'A1c',t:'На рассмотрении в суде',k:'cyan'}),'gray');
 assert.equal(key({id:'A',t:'Судебный акт вынесен'}),'blue');
});
test('spotlight selects only target, direct rule neighbors and actual transition peers',()=>{
 const links=[{from:'parent',to:'x'},{from:'x',to:'child'},{from:'child',to:'grandchild'},{from:'other',to:'other2'}];
 const routes=[{from:'x',to:'destination'},{from:'source',to:'x'},{from:'other',to:'other2'}];
 const peers=context.spotlightPeers('x',links,routes);
 assert.deepEqual([...peers].sort(),['child','destination','parent','source','x']);
 assert.equal(links.length,4);assert.equal(routes.length,3);
});

test('premium theme switch is visible, persisted through preferences, and link types remain distinct',()=>{
 assert.match(html,/id="themeToggle"/);
 assert.match(source,/function syncThemeButton\(\)/);
 assert.match(source,/prefs\.theme=prefs\.theme==='dark'\?'light':'dark'/);
 assert.match(source,/document\.body\.dataset\.theme=theme/);
 assert.match(css,/\.theme-toggle/);
 assert.match(css,/\.base-edge\.extra-edge/);
 assert.match(css,/\.base-edge\.return-edge/);
 assert.match(css,/\.spotlight-active \.base-edge\.spot-link/);
 assert.match(css,/body\[data-theme=light\]/);
});

test('light theme is warm and low-glare, and the canvas has no dotted grid',()=>{
 assert.match(css,/body\[data-theme=light\]\{[^}]*--bg:#deddd5/s);
 assert.match(css,/--surface:#e9e7df/);
 assert.match(css,/--card:#f0eee7/);
 assert.match(css,/body\[data-theme=light\] \.node\[data-card-color\]\[data-node-role=entry\]/);
 assert.match(css,/\.board-scroll\{[^}]*background-image:linear-gradient/s);
 assert.match(css,/body\[data-theme=light\] \.board-scroll\{[^}]*linear-gradient/s);
 assert.doesNotMatch(css,/background-image:radial-gradient/);
 assert.doesNotMatch(css,/repeating-radial-gradient/);
});

test('high-DPI canvas uses native layout zoom instead of bitmap-like CSS transforms',()=>{
 assert.match(source,/canvas\.style\.zoom=String\(scale\)/);
 assert.match(source,/canvas\.style\.transform='none'/);
 assert.match(source,/canvasOffset\.x\/scale/);
 assert.doesNotMatch(source,/canvas\.style\.transform='scale\('/);
 assert.match(css,/#canvas \.edges\{\s*shape-rendering:geometricPrecision/);
 assert.match(css,/#canvas \.node-name,#canvas \.count/);
});
test('vector paths and typography request precision rendering without changing the map geometry',()=>{
 assert.match(css,/stroke-linecap:round/);
 assert.match(css,/stroke-linejoin:round/);
 assert.match(css,/text-rendering:optimizeLegibility/);
 assert.match(css,/font-kerning:normal/);
});
