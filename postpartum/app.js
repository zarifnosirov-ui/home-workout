(function(){
"use strict";
const HWP=window.HW;
if(!HWP.profile||HWP.profile.program!=="postpartum") throw new Error("redirecting to the start screen / other program");
/* ---------- language: Russian text is written here, English comes from en.js ---------- */
const EN=HWP.lang==="en";
const tr=(ru,en)=>EN?en:ru;
const NAME=()=>HWP.profile.name||"";
document.title=tr("Мамин тонус","Mom's Tone");
/* ---------- storage ---------- */
const KEY="mamin-tonus-v1";
function load(){try{const s=localStorage.getItem(KEY);return s?JSON.parse(s):null}catch(e){return null}}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){} if(S.profile) HWP.team.publish()}
const DEFAULT={profile:null,done:{},log:[],tab:"today"};
let S=Object.assign({},DEFAULT,load()||{});
if(!S.done)S.done={}; if(!S.log)S.log=[];

/* ---------- exercise library ----------
 cat: breath | pelvic | posture | core | tone | stretch
 ph: minimum phase (0..3); maxPh: hide from this phase on (simpler versions)
 mode: time (work sec) | reps; side: per side; unsafeDR: avoid with diastasis/doming
 minW: minimum weeks after birth (natural), csW: minimum weeks after C-section */
const EX=[
 {id:"b360",cat:"breath",ph:0,name:"Дыхание 360°",sub:"Основа восстановления пресса и тазового дна",mode:"time",work:60,sets:1,rest:10,
  cues:["Лёжа на спине, колени согнуты, ладони на нижних рёбрах.","Вдох носом: рёбра расходятся в стороны и назад, живот мягко наполняется.","Выдох через губы трубочкой: живот и рёбра мягко «собираются» к центру.","Плечи и шея расслаблены, без усилия."]},
 {id:"kegel",cat:"pelvic",ph:0,name:"Тазовое дно на выдохе",sub:"Медленные и быстрые сжатия",mode:"reps",reps:10,sets:2,rest:20,tempo:6,
  cues:["Вдох — расслабьте низ живота и промежность.","Выдох — мягко сожмите и подтяните мышцы, как будто сдерживаете мочеиспускание и газы.","Удержите 3–5 секунд, затем полностью расслабьте (это так же важно, как сжатие).","Последние 5 повторов — быстрые: сжать-отпустить.","Ягодицы и бёдра не напрягаются, дыхание не задерживается."]},
 {id:"tva",cat:"core",ph:0,name:"Активация глубокой мышцы живота",sub:"Поперечная мышца — «внутренний корсет»",mode:"reps",reps:10,sets:2,rest:20,tempo:6,
  cues:["Лёжа на спине, колени согнуты.","На выдохе подтяните тазовое дно, затем мягко втяните низ живота к позвоночнику (на 30% усилия).","Удержите 5 секунд, продолжая дышать.","Поясница остаётся в нейтральном положении, не вдавливайте её в пол."]},
 {id:"tilt",cat:"core",ph:0,maxPh:2,name:"Наклоны таза лёжа",sub:"Мягкая подвижность поясницы",mode:"reps",reps:12,sets:1,rest:15,tempo:3,
  cues:["Лёжа на спине, колени согнуты.","На выдохе мягко подкрутите таз, прижимая поясницу к полу.","На вдохе верните таз в исходное положение.","Движение маленькое и медленное."]},
 {id:"heel",cat:"core",ph:0,maxPh:2,name:"Скольжение пяткой",sub:"Пресс работает, пока нога движется",mode:"reps",reps:8,sets:2,rest:20,tempo:4,side:true,
  cues:["Лёжа на спине, колени согнуты, на выдохе активируйте глубокую мышцу живота.","Медленно скользите одной пяткой по полу, выпрямляя ногу.","На вдохе верните ногу. Таз не качается.","Следите за животом: если по центру появляется «гребень» — уменьшите амплитуду."]},
 {id:"bridge",cat:"core",ph:0,minW:2,csW:4,name:"Ягодичный мост",sub:"Ягодицы и задняя поверхность — опора для спины",mode:"reps",reps:12,sets:2,rest:30,tempo:4,
  cues:["Лёжа на спине, стопы на ширине таза.","Выдох: подтяните тазовое дно и поднимите таз до прямой линии плечи–колени.","Наверху сожмите ягодицы на 2 секунды, не прогибайте поясницу.","Вдох: медленно опуститесь."]},
 {id:"march",cat:"core",ph:1,maxPh:2,name:"Марш лёжа",sub:"Устойчивость таза",mode:"reps",reps:8,sets:2,rest:20,tempo:4,side:true,
  cues:["Лёжа на спине, колени согнуты, пресс мягко активирован.","На выдохе поднимите одну согнутую ногу до 90° в бедре.","Опустите на вдохе, затем другая нога.","Поясница и таз неподвижны."]},
 {id:"deadbug1",cat:"core",ph:1,maxPh:3,name:"Мёртвый жук — только ноги",sub:"Безопасный пресс при диастазе",mode:"reps",reps:6,sets:2,rest:30,tempo:5,side:true,
  cues:["Лёжа на спине, обе ноги подняты, колени согнуты под 90°, руки вверх.","На выдохе медленно коснитесь пяткой пола, затем верните.","Поясница не отрывается от пола, рёбра «закрыты».","Если живот выпирает «домиком» — делайте с одной ногой на полу."]},
 {id:"deadbug2",cat:"core",ph:2,name:"Мёртвый жук",sub:"Противоположные рука и нога",mode:"reps",reps:8,sets:3,rest:30,tempo:5,side:true,
  cues:["Исходное — как в версии «только ноги».","На выдохе одновременно опускайте правую руку за голову и левую ногу почти до пола.","Вернитесь на вдохе, смените сторону.","Медленно, контроль важнее амплитуды."]},
 {id:"birddog",cat:"core",ph:1,csW:10,name:"Птица-собака",sub:"Пресс + спина + осанка",mode:"reps",reps:8,sets:2,rest:30,tempo:5,side:true,
  cues:["На четвереньках: ладони под плечами, колени под тазом.","На выдохе вытяните правую руку и левую ногу в одну линию.","Задержка 2 секунды, спина как стол, живот не провисает.","Вернитесь и смените сторону."]},
 {id:"sideplankk",cat:"core",ph:2,name:"Боковая планка с колен",sub:"Косые мышцы и талия",mode:"time",work:20,sets:2,rest:25,side:true,
  cues:["Лёжа на боку, опора на предплечье, колени согнуты.","На выдохе поднимите таз — прямая линия от головы до коленей.","Дышите ровно, плечо над локтем.","Если тянет шов или внизу живота тяжесть — остановитесь."]},
 {id:"plankwall",cat:"core",ph:1,maxPh:3,csW:10,name:"Планка у стены / стола",sub:"Подготовка к планке",mode:"time",work:20,sets:3,rest:20,
  cues:["Предплечья на стене или краю стола, ноги отставлены назад.","Тело — прямая линия, ягодицы слегка напряжены.","Дышите: на выдохе подтягивайте тазовое дно и низ живота.","Чем ниже опора, тем сложнее."]},
 {id:"plankknee",cat:"core",ph:2,unsafeDR:true,name:"Планка с колен",sub:"Когда нет диастаза и «домика»",mode:"time",work:25,sets:3,rest:25,
  cues:["Опора на предплечья и колени.","Таз не поднимается и не провисает.","Смотрите на живот: если по центру выпирает — вернитесь к планке у стола.","Дышите ровно."]},
 {id:"plank",cat:"core",ph:3,unsafeDR:true,name:"Планка",sub:"Полная версия",mode:"time",work:30,sets:3,rest:30,
  cues:["Опора на предплечья и носки.","Прямая линия от пяток до макушки.","Тазовое дно и низ живота подтянуты, дыхание свободное.","Лучше 3×20 секунд качественно, чем 60 секунд с прогибом."]},
 {id:"bridge1",cat:"core",ph:3,name:"Мост на одной ноге",sub:"Сила ягодиц и устойчивость",mode:"reps",reps:8,sets:2,rest:30,tempo:4,side:true,
  cues:["Как обычный мост, но одна нога выпрямлена или прижата к груди.","Таз поднимается ровно, без перекоса.","Пауза наверху 2 секунды."]},

 {id:"chintuck",cat:"posture",ph:0,name:"Подбородок назад",sub:"Против «шеи вперёд» после кормлений",mode:"reps",reps:10,sets:1,rest:10,tempo:4,
  cues:["Сидя или стоя, макушка тянется вверх.","Плавно отведите голову назад, делая «двойной подбородок».","Удержите 3 секунды, взгляд прямо.","Плечи опущены."]},
 {id:"scap",cat:"posture",ph:0,name:"Сведение лопаток",sub:"Раскрывает грудь, убирает сутулость",mode:"reps",reps:12,sets:2,rest:15,tempo:4,
  cues:["Сидя прямо, руки вдоль тела или согнуты в локтях.","Сведите лопатки назад и вниз, как будто кладёте их в задние карманы.","Удержите 3 секунды. Плечи к ушам не поднимаются.","Расслабьте и повторите."]},
 {id:"catcow",cat:"posture",ph:0,minW:2,csW:6,name:"Кошка-корова",sub:"Подвижность всего позвоночника",mode:"reps",reps:8,sets:1,rest:10,tempo:5,
  cues:["На четвереньках.","Выдох — округлите спину, подтяните живот и тазовое дно.","Вдох — плавно прогнитесь, раскрывая грудь, взгляд вперёд.","Без резких движений, по комфорту."]},
 {id:"openbook",cat:"posture",ph:0,name:"Открытая книга",sub:"Грудной отдел и плечи",mode:"reps",reps:6,sets:1,rest:10,tempo:6,side:true,
  cues:["Лёжа на боку, колени согнуты и сложены вместе, руки вытянуты вперёд.","На вдохе отведите верхнюю руку по дуге назад, следя за ней взглядом.","Колени остаются вместе.","На выдохе верните руку."]},
 {id:"doorway",cat:"posture",ph:0,name:"Растяжка груди в дверном проёме",sub:"Снимает зажим от ношения ребёнка",mode:"time",work:30,sets:2,rest:10,
  cues:["Предплечья на косяках двери, локти на уровне плеч.","Сделайте небольшой шаг вперёд до мягкого растяжения в груди.","Живот подтянут, поясница не прогибается.","Дышите спокойно."]},
 {id:"wallangel",cat:"posture",ph:1,name:"Ангел у стены",sub:"Главное упражнение для осанки",mode:"reps",reps:10,sets:2,rest:20,tempo:5,
  cues:["Спина, затылок и ягодицы у стены, стопы чуть впереди.","Руки «буквой W» прижаты к стене.","Медленно скользите руками вверх и вниз, не отрывая от стены.","Рёбра не выпирают вперёд."]},
 {id:"pullapart",cat:"posture",ph:1,name:"Разведение рук с резинкой",sub:"Можно с полотенцем, если нет резинки",mode:"reps",reps:12,sets:2,rest:20,tempo:4,
  cues:["Руки перед собой на уровне груди, держите резинку или натянутое полотенце.","Разведите руки в стороны, сводя лопатки.","Медленно вернитесь.","Шея расслаблена, плечи опущены."]},
 {id:"ytw",cat:"posture",ph:2,name:"Y-T-W лёжа на животе",sub:"Укрепляет верх спины",mode:"reps",reps:6,sets:2,rest:25,tempo:6,
  cues:["Лёжа на животе (можно подушку под грудь, если кормите).","Поднимите руки буквой Y, задержитесь, затем T, затем W.","Лоб над полом, шея длинная.","Лопатки сводятся и опускаются."]},
 {id:"row",cat:"posture",ph:2,name:"Тяга к поясу в наклоне",sub:"С бутылками воды или гантелями",mode:"reps",reps:12,sets:2,rest:30,tempo:4,
  cues:["Ноги на ширине таза, наклон вперёд с прямой спиной, колени мягкие.","На выдохе подтяните вес к поясу, сводя лопатки.","Опустите медленно.","Живот подтянут, спина не округляется."]},

 {id:"clam",cat:"tone",ph:0,minW:2,csW:4,name:"Ракушка",sub:"Ягодицы и стабильность таза",mode:"reps",reps:12,sets:2,rest:20,tempo:3,side:true,
  cues:["Лёжа на боку, колени согнуты, стопы вместе.","На выдохе раскройте верхнее колено, не отрывая стоп.","Таз не заваливается назад.","Медленно закройте."]},
 {id:"sidelift",cat:"tone",ph:1,name:"Отведение ноги лёжа на боку",sub:"Бока бёдер и ягодицы",mode:"reps",reps:12,sets:2,rest:20,tempo:3,side:true,
  cues:["Лёжа на боку, нижняя нога согнута, верхняя прямая.","Поднимите прямую ногу вверх, носок смотрит вперёд.","Не отклоняйте корпус назад.","Опустите медленно."]},
 {id:"sitstand",cat:"tone",ph:1,maxPh:2,name:"Присед на стул",sub:"Ноги и ягодицы, безопасно",mode:"reps",reps:10,sets:2,rest:30,tempo:4,
  cues:["Встаньте перед стулом, стопы на ширине плеч.","Отводя таз назад, сядьте на стул и сразу встаньте.","Колени смотрят в сторону носков.","Вставая — выдох и подтяжка тазового дна."]},
 {id:"squat",cat:"tone",ph:2,name:"Приседания",sub:"Классика для ног и ягодиц",mode:"reps",reps:12,sets:3,rest:30,tempo:4,
  cues:["Стопы чуть шире плеч, носки немного наружу.","Таз назад и вниз, грудь раскрыта.","Вставая — выдох, тазовое дно подтягивается.","Можно держать ребёнка или бутылку воды для нагрузки."]},
 {id:"lunge",cat:"tone",ph:2,name:"Обратный выпад с опорой",sub:"Ягодицы и баланс",mode:"reps",reps:8,sets:2,rest:30,tempo:4,side:true,
  cues:["Держитесь рукой за стул или стену.","Шагните одной ногой назад и опуститесь вниз.","Переднее колено над стопой.","Вернитесь, оттолкнувшись передней пяткой."]},
 {id:"pushwall",cat:"tone",ph:1,maxPh:2,name:"Отжимания от стены",sub:"Руки и грудь без нагрузки на пресс",mode:"reps",reps:10,sets:2,rest:20,tempo:3,
  cues:["Ладони на стене на уровне плеч, тело прямое.","Согните локти под 45° к телу, приближая грудь к стене.","Выдох — оттолкнитесь.","Чем дальше стопы, тем сложнее."]},
 {id:"pushtable",cat:"tone",ph:2,unsafeDR:true,name:"Отжимания от стола или с колен",sub:"Сила рук и груди",mode:"reps",reps:10,sets:2,rest:30,tempo:3,
  cues:["Ладони на краю устойчивого стола (или на полу с колен).","Тело — одна линия.","Если живот выпирает по центру — вернитесь к стене."]},
 {id:"calf",cat:"tone",ph:1,name:"Подъём на носки",sub:"Икры и кровообращение ног",mode:"reps",reps:15,sets:2,rest:20,tempo:2,
  cues:["Держитесь за опору.","Поднимитесь на носки, задержитесь на секунду.","Медленно опуститесь."]},
 {id:"sumo",cat:"tone",ph:3,name:"Сумо-присед с удержанием",sub:"Внутренняя поверхность бёдер",mode:"reps",reps:10,sets:3,rest:30,tempo:5,
  cues:["Широкая стойка, носки наружу.","Опуститесь вниз, задержитесь 2 секунды.","Колени смотрят туда же, куда носки.","Вставая — выдох."]},
 {id:"stepup",cat:"tone",ph:3,name:"Шаги на ступеньку",sub:"Ноги, ягодицы, выносливость",mode:"reps",reps:10,sets:2,rest:30,tempo:3,side:true,
  cues:["Устойчивая ступенька или низкая скамья.","Встаньте одной ногой, полностью выпрямляясь наверху.","Спускайтесь медленно.","Держитесь за перила при необходимости."]},

 {id:"child",cat:"stretch",ph:0,minW:3,csW:6,name:"Поза ребёнка",sub:"Расслабление спины",mode:"time",work:45,sets:1,rest:0,
  cues:["Колени широко, таз к пяткам, руки вытянуты вперёд.","Дышите в спину и рёбра.","Если давит на живот — подложите подушку."]},
 {id:"neck",cat:"stretch",ph:0,name:"Растяжка шеи",sub:"Снимает напряжение трапеций",mode:"time",work:20,sets:1,rest:5,side:true,
  cues:["Сидя прямо, наклоните ухо к плечу.","Противоположное плечо опускается вниз.","Дышите, не давите рукой сильно."]},
 {id:"hipflex",cat:"stretch",ph:1,name:"Растяжка передней поверхности бедра",sub:"Против прогиба в пояснице",mode:"time",work:30,sets:1,rest:5,side:true,
  cues:["Полувыпад, заднее колено на коврике.","Подкрутите таз, сожмите ягодицу задней ноги.","Почувствуйте растяжение спереди бедра.","Без прогиба в пояснице."]}
];
if(EN) for(const e of EX){const x=window.PP_EN.EX[e.id]; if(x){e.name=x[0];e.sub=x[1];e.cues=x[2]}}
const byId=Object.fromEntries(EX.map(e=>[e.id,e]));

const PHASES=[
 {n:0,name:tr("Бережное восстановление","Gentle recovery"),short:tr("Фаза 1","Phase 1"),desc:tr("Дыхание, тазовое дно, осанка, прогулки. Без прыжков, скручиваний и тяжестей.","Breathing, pelvic floor, posture, walks. No jumping, crunches or heavy lifting.")},
 {n:1,name:tr("Фундамент","Foundation"),short:tr("Фаза 2","Phase 2"),desc:tr("Включаем глубокие мышцы живота и ягодицы, учимся держать осанку под нагрузкой.","Switching on the deep core and glutes, learning to hold posture under load.")},
 {n:2,name:tr("Укрепление","Strengthening"),short:tr("Фаза 3","Phase 3"),desc:tr("Приседания, выпады, боковые планки, работа на спину. Нагрузка растёт постепенно.","Squats, lunges, side planks, back work. The load grows step by step.")},
 {n:3,name:tr("Тонус","Tone"),short:tr("Фаза 4","Phase 4"),desc:tr("Полноценные силовые тренировки и выносливость, если нет симптомов.","Full strength training and stamina, if there are no symptoms.")}
];

/* weekday focus: 0=Sun..6=Sat */
const FOCUS={1:"posture",2:"core",3:"tone",4:"posture",5:"core",6:"tone",0:"rest"};
const FOCUS_RU={posture:"Осанка",core:"Живот и пресс",tone:"Тонус всего тела",rest:"Восстановление"};
const FOCUS_EN={posture:"Posture",core:"Belly and core",tone:"Full-body tone",rest:"Recovery"};
const FOCUS_NAME=EN?FOCUS_EN:FOCUS_RU;
const FOCUS_SUB=EN?{posture:"Shoulders, upper back, neck",core:"Deep core muscles and pelvic floor",tone:"Legs, glutes, arms",rest:"Breathing, stretching and a walk"}
  :{posture:"Плечи, грудной отдел, шея",core:"Глубокие мышцы живота и тазовое дно",tone:"Ноги, ягодицы, руки",rest:"Дыхание, растяжка и прогулка"};
const CAT_NAME=EN?{breath:"Breathing",pelvic:"Pelvic floor",posture:"Posture",core:"Core",tone:"Tone",stretch:"Stretching"}
  :{breath:"Дыхание",pelvic:"Тазовое дно",posture:"Осанка",core:"Пресс",tone:"Тонус",stretch:"Растяжка"};
const DAYS=EN?["Sun","Mon","Tue","Wed","Thu","Fri","Sat"]:["Вс","Пн","Вт","Ср","Чт","Пт","Сб"];
const MONTHS=EN?["January","February","March","April","May","June","July","August","September","October","November","December"]
  :["января","февраля","марта","апреля","мая","июня","июля","августа","сентября","октября","ноября","декабря"];
const BLOCK=b=>EN?({"Разминка":"Warm-up","Основная часть":"Main part","Заминка":"Cool-down"}[b]||b):b;

/* ---------- helpers ---------- */
const $=(s,r=document)=>r.querySelector(s);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const pad=n=>String(n).padStart(2,"0");
const ymd=d=>d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
const today=()=>ymd(new Date());
function weeksSince(dateStr){if(!dateStr)return null;const d=new Date(dateStr+"T00:00:00");return Math.max(0,Math.floor((Date.now()-d)/(7*864e5)))}
function fmtDur(sec){const m=Math.round(sec/60);return m<1?tr("<1 мин","<1 min"):m+tr(" мин"," min")}
function fmtClock(s){s=Math.max(0,Math.ceil(s));return Math.floor(s/60)+":"+pad(s%60)}
function plural(n,a,b,c,e1,eN){if(EN&&e1!==undefined)return Math.abs(n)===1?e1:eN; n=Math.abs(n)%100;const n1=n%10;if(n>10&&n<20)return c;if(n1>1&&n1<5)return b;if(n1==1)return a;return c}

function phaseInfo(p){
  const w=weeksSince(p.birth);
  const cs=p.delivery==="cs";
  let ph;
  if(w===null) ph=0;
  else if(w<(cs?8:6)) ph=0;
  else if(w<(cs?14:12)) ph=1;
  else if(w<26) ph=2;
  else ph=3;
  let capped=false;
  if(p.symptoms && p.symptoms.length && !p.symptoms.includes("none") && ph>1){ph=1;capped=true}
  if(typeof p.phaseOverride==="number") ph=p.phaseOverride;
  if(!p.cleared && ph>0 && w!==null && w>=(cs?8:6)) { /* not cleared by doctor yet */ }
  return {ph,w,cs,capped};
}
function hasDR(p){return p.dr==="yes"||p.dr==="unsure"}
function eligible(e,p,ph,w){
  if(e.ph>ph) return false;
  if(typeof e.maxPh==="number" && ph>e.maxPh) return false;
  if(e.unsafeDR && hasDR(p)) return false;
  const ww=w===null?99:w;
  if(p.delivery==="cs"){ if(e.csW && ww<e.csW) return false; }
  else { if(e.minW && ww<e.minW) return false; }
  return true;
}
function exDur(e,sets){
  sets=sets||e.sets; const sides=e.side?2:1;
  const work=e.mode==="time"?e.work:e.reps*(e.tempo||3);
  return sets*(work*sides+e.rest);
}
function seedFrom(str){let h=2166136261;for(const c of str){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0}
function rotate(arr,k){if(!arr.length)return arr;k%=arr.length;return arr.slice(k).concat(arr.slice(0,k))}

/* build a workout for a given date */
function buildWorkout(dateStr){
  const p=S.profile; const {ph,w}=phaseInfo(p);
  const d=new Date(dateStr+"T00:00:00");
  const focus=FOCUS[d.getDay()];
  const budget=(p.minutes||15)*60;
  const pool=c=>EX.filter(e=>e.cat===c&&eligible(e,p,ph,w));
  const seed=seedFrom(dateStr);
  const items=[]; let total=0;
  const add=(e,block,sets)=>{const s=sets||e.sets;items.push({id:e.id,block,sets:s});total+=exDur(e,s)};
  // warm-up: breathing always; pelvic floor always in phase 0-1 or with symptoms
  add(byId.b360,"Разминка");
  const needPF=ph<=1||(p.symptoms&&p.symptoms.length&&!p.symptoms.includes("none"));
  if(needPF||focus==="core"||focus==="rest") add(byId.kegel,"Разминка");
  // cooldown chosen first so we reserve time
  const st=rotate(pool("stretch"),seed); const cool=[];
  let coolT=0;
  for(const e of st){ if(cool.length>=(budget>=1200?2:1))break; cool.push(e); coolT+=exDur(e); }
  // main blocks
  let mainCats;
  if(focus==="posture") mainCats=["posture","posture","core","posture","tone"];
  else if(focus==="core") mainCats=["core","core","posture","core","tone"];
  else if(focus==="tone") mainCats=["tone","tone","core","tone","posture"];
  else mainCats=["posture","core"];
  const pools={}; ["posture","core","tone"].forEach(c=>{
    let arr=pool(c);
    // TVA activation should lead core work in early phases
    if(c==="core"&&ph<=1){const t=arr.filter(e=>e.id==="tva");arr=t.concat(rotate(arr.filter(e=>e.id!=="tva"),seed))}
    else arr=rotate(arr,seed+c.length);
    pools[c]=arr;
  });
  const used=new Set(items.map(i=>i.id));
  const restDay=focus==="rest";
  const limit=restDay?Math.min(budget,600):budget;
  let guard=0, i=0;
  while(guard++<40){
    const c=mainCats[i%mainCats.length]; i++;
    const e=pools[c].find(x=>!used.has(x.id));
    if(!e){ if(mainCats.every(cc=>!pools[cc].some(x=>!used.has(x.id))))break; continue; }
    let sets=restDay?1:e.sets;
    const dur=exDur(e,sets);
    if(total+dur+coolT>limit+45){
      if(sets>1 && total+exDur(e,1)+coolT<=limit+45){ sets=1; } else { used.add(e.id); if(total+coolT>=limit-60)break; continue; }
    }
    used.add(e.id); add(e,"Основная часть",sets);
  }
  cool.forEach(e=>add(e,"Заминка"));
  return {focus,items,total,ph,date:dateStr};
}

/* ---------- rendering ---------- */
const app=$("#app"), tabs=$("#tabs");
const ICON={
 warn:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17h.01"/></svg>',
 info:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>',
 check:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></svg>',
 play:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l13-7.5z"/></svg>',
 pause:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>',
 prev:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>',
 next:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
 close:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>'
};

function render(){
  if(!S.profile){tabs.hidden=true;renderOnboarding();return}
  tabs.hidden=false;
  tabs.querySelectorAll(".tab").forEach(b=>b.setAttribute("aria-current",b.dataset.tab===S.tab?"page":"false"));
  const head=`<header class="top"><div class="brand">${tr("Мамин тонус","Mom's Tone")}<small>${esc(phaseLine())}</small></div><button class="btn ghost small" id="settingsBtn">${tr("Настройки","Settings")}</button></header>`;
  let body="";
  if(S.tab==="today")body=viewToday();
  else if(S.tab==="plan")body=viewPlan();
  else if(S.tab==="progress")body=viewProgress();
  else if(S.tab==="learn")body=viewLearn();
  else if(S.tab==="settings")body=viewSettings();
  else if(S.tab==="together")body="";
  app.innerHTML=head+`<main class="stack-l">${body}</main>`;
  if(S.tab==="together") HWP.team.render(app.querySelector("main"));
  $("#settingsBtn").onclick=()=>{S.tab="settings";save();render();window.scrollTo(0,0)};
  bindView();
}
function phaseLine(){const {ph,w}=phaseInfo(S.profile);return PHASES[ph].short+" · "+(w===null?"":w+" "+plural(w,"неделя","недели","недель","week","weeks")+tr(" после родов"," after birth"))}

function workoutList(wk){
  let html="",last="",n=0;
  for(const it of wk.items){
    const e=byId[it.id];
    if(it.block!==last){html+=`<div class="block-h">${esc(BLOCK(it.block))}</div>`;last=it.block}
    n++;
    const amount=e.mode==="time"?`${it.sets}×${e.work} ${tr("сек","s")}`:`${it.sets}×${e.reps}`;
    html+=`<div class="ex ex-t">${thumbHTML(e.id)}<div class="t"><b>${n}. ${esc(e.name)}</b><span>${esc(CAT_NAME[e.cat])}${e.side?tr(" · на каждую сторону"," · each side"):""}</span></div><div class="d">${amount}</div></div>`;
  }
  return `<div class="ex-list">${html}</div>`;
}

function viewToday(){
  const p=S.profile, t=today(), wk=buildWorkout(t), done=!!S.done[t];
  const {ph,w,cs,capped}=phaseInfo(p);
  const d=new Date();
  const weekStart=new Date(d); weekStart.setDate(d.getDate()-((d.getDay()+6)%7));
  let week="";
  for(let i=0;i<7;i++){const x=new Date(weekStart);x.setDate(weekStart.getDate()+i);const k=ymd(x);
    week+=`<div class="day${S.done[k]?" done":""}${k===t?" today":""}"><span class="muted">${DAYS[x.getDay()]}</span><b>${x.getDate()}</b><span class="dot" aria-label="${S.done[k]?tr("выполнено","done"):tr("нет","not done")}"></span></div>`}
  const notes=[];
  const early=w!==null&&w<(cs?8:6);
  if(early) notes.push(`<div class="note warn">${ICON.info}<p>${tr(`<strong>Первые ${cs?8:6} недель</strong> — только дыхание, тазовое дно, осанка и прогулки. Перед переходом к следующей фазе нужен осмотр врача (обычно на 6-й неделе).`,`<strong>The first ${cs?8:6} weeks</strong> are only breathing, pelvic floor, posture and walks. See your doctor before moving to the next phase (usually at the 6-week check).`)}</p></div>`);
  else if(!p.cleared) notes.push(`<div class="note warn">${ICON.info}<p>${tr("Отметьте в настройках, когда врач разрешит нагрузки. До этого программа не поднимается выше бережных упражнений.","Mark it in Settings once your doctor clears you for exercise. Until then the program stays with gentle exercises.")}</p></div>`);
  if(capped) notes.push(`<div class="note stop">${ICON.warn}<p>${tr("Есть симптомы со стороны тазового дна, поэтому нагрузка ограничена фазой «Фундамент». Лучшее, что можно сделать, — показаться гинекологу или реабилитологу по тазовому дну.","You have pelvic floor symptoms, so the load is capped at the Foundation phase. The best thing to do is to see a gynaecologist or a pelvic floor physiotherapist.")}</p></div>`);
  const info=[];
  if(hasDR(p)) info.push(`<div class="note sage">${ICON.check}<p>${tr("Программа учитывает диастаз: без скручиваний, полных планок и отжиманий с пола. Делайте проверку раз в 2 недели во вкладке «Прогресс».","The program accounts for diastasis: no crunches, full planks or floor push-ups. Check it every 2 weeks in the Progress tab.")}</p></div>`);
  const focusName=FOCUS_NAME[wk.focus];
  return `
  <section class="hero" aria-labelledby="todayH">
    <span class="eyebrow">${done?"✓ ":""}${NAME()?esc(NAME())+", ":""}${tr("сегодня","today")} · ${DAYS[d.getDay()]}, ${EN?MONTHS[d.getMonth()]+" "+d.getDate():d.getDate()+" "+MONTHS[d.getMonth()]}</span>
    <h1 id="todayH">${esc(focusName)}</h1>
    <p>${esc(FOCUS_SUB[wk.focus])}</p>
    <div class="meta"><span>${fmtDur(wk.total)}</span><span>${wk.items.length} ${plural(wk.items.length,"упражнение","упражнения","упражнений","exercise","exercises")}</span><span>${esc(PHASES[ph].name)}</span></div>
    ${done?`<p style="font-weight:700">✓ ${tr("Сегодня уже сделано. Отличная работа!","Done for today. Great work!")}</p>`:""}
    <button class="btn block${done?" ghost":""}" id="startBtn">${done?tr("Повторить тренировку","Repeat the workout"):"▶ "+tr("Начать тренировку","Start workout")}</button>
  </section>
  ${notes.join("")}
  <section class="stack"><div class="row" style="justify-content:space-between"><h2>${tr("Эта неделя","This week")}</h2><span class="chip sage">${countWeek()} ${tr("из","of")} 6</span></div><div class="week">${week}</div></section>
  <section class="card stack"><h2>${tr("План на сегодня","Today's plan")}</h2>${workoutList(wk)}</section>
  ${info.join("")}
  <section class="card stack">
    <h2>${tr("Каждый день, вне тренировки","Every day, outside the workout")}</h2>
    <div class="ex-list">
      <div class="ex"><div class="n">1</div><div class="t"><b>${tr("Прогулка с коляской","A walk with the stroller")}</b><span>${tr("20–30 минут в бодром темпе. Это главный «жиросжигатель» без вреда для лактации.","20–30 minutes at a brisk pace. The main fat burner, with no harm to breastfeeding.")}</span></div><div class="d"></div></div>
      <div class="ex"><div class="n">2</div><div class="t"><b>${tr("Тазовое дно — 3 раза в день","Pelvic floor — 3 times a day")}</b><span>${tr("10 медленных + 10 быстрых сжатий, например во время кормления.","10 slow + 10 quick squeezes, for example while feeding.")}</span></div><div class="d"></div></div>
      <div class="ex"><div class="n">3</div><div class="t"><b>${tr("Осанка при кормлении","Posture while feeding")}</b><span>${tr("Подушка под ребёнка, спина на опоре, плечи опущены. Ребёнка к груди, а не грудь к ребёнку.","A pillow under the baby, back supported, shoulders down. Bring the baby to the breast, not the breast to the baby.")}</span></div><div class="d"></div></div>
    </div>
  </section>`;
}
function countWeek(){const d=new Date();const ws=new Date(d);ws.setDate(d.getDate()-((d.getDay()+6)%7));let c=0;for(let i=0;i<7;i++){const x=new Date(ws);x.setDate(ws.getDate()+i);if(S.done[ymd(x)])c++}return c}

function viewPlan(){
  const p=S.profile; const {ph,w}=phaseInfo(p);
  const d=new Date(); const ws=new Date(d); ws.setDate(d.getDate()-((d.getDay()+6)%7));
  let days="";
  for(let i=0;i<7;i++){const x=new Date(ws);x.setDate(ws.getDate()+i);const k=ymd(x);const wk=buildWorkout(k);
    days+=`<details class="k"${k===today()?" open":""}><summary><span>${DAYS[x.getDay()]} · ${esc(FOCUS_NAME[wk.focus])} <span class="muted" style="font-weight:500">· ${fmtDur(wk.total)}</span>${S.done[k]?` <span class="chip sage">${tr("готово","done")}</span>`:""}</span></summary><div class="body">${workoutList(wk)}<button class="btn ghost small" data-start="${k}">${tr("Начать эту тренировку","Start this workout")}</button></div></details>`}
  let phases=PHASES.map(x=>`<div class="ex"><div class="n" style="${x.n===ph?"background:var(--accent);color:var(--accent-ink)":""}">${x.n+1}</div><div class="t"><b>${esc(x.name)}</b><span>${esc(x.desc)}</span></div><div class="d">${(EN?["0–6 wk","6–12 wk","3–6 mo","6+ mo"]:["0–6 нед","6–12 нед","3–6 мес","6+ мес"])[x.n]}</div></div>`).join("");
  return `
  <section class="stack"><h1>${tr("Программа","Program")}</h1><p class="muted">${tr(`Шесть тренировок в неделю по ${p.minutes} минут: осанка, живот, тонус — по кругу. Воскресенье — лёгкий день.`,`Six workouts a week, ${p.minutes} minutes each: posture, core, tone in rotation. Sunday is a light day.`)}</p></section>
  <section class="stack">${days}</section>
  <section class="card stack"><h2>${tr("Фазы восстановления","Recovery phases")}</h2><p class="muted" style="font-size:14px">${p.delivery==="cs"?tr("После кесарева сечения каждая фаза начинается примерно на 2 недели позже.","After a C-section each phase starts about 2 weeks later."):tr("Переход в следующую фазу — только если нет симптомов (см. «Знания» → «Когда остановиться»).","Move to the next phase only if you have no symptoms (see Learn → When to stop).")}</p><div class="ex-list">${phases}</div></section>
  <section class="card stack"><h2>${tr("Все упражнения","All exercises")}</h2>${allExercises(ph,w)}</section>`;
}
function allExercises(ph,w){
  const p=S.profile; let html="";
  for(const c of ["breath","pelvic","core","posture","tone","stretch"]){
    const list=EX.filter(e=>e.cat===c);
    html+=`<div class="block-h">${CAT_NAME[c]}</div>`;
    html+=list.map(e=>{const ok=eligible(e,p,ph,w);
      return `<details class="k" style="border:0;padding:0;background:none"><summary style="padding:10px 0"><span>${esc(e.name)} ${ok?"":`<span class="chip">${tr("позже","later")}</span>`}</span></summary><div class="body">${mediaHTML(e.id)}<p class="muted">${esc(e.sub)}</p><ol>${e.cues.map(x=>`<li>${esc(x)}</li>`).join("")}</ol></div></details>`}).join("");
  }
  return html;
}

function viewProgress(){
  const days=Object.keys(S.done).filter(k=>S.done[k]).sort();
  let streak=0;{const d=new Date();if(!S.done[ymd(d)])d.setDate(d.getDate()-1);while(S.done[ymd(d)]){streak++;d.setDate(d.getDate()-1)}}
  const mins=days.reduce((a,k)=>a+(S.done[k].min||0),0);
  const log=S.log.slice().sort((a,b)=>a.date<b.date?-1:1);
  const rows=log.slice().reverse().map((r,i)=>`<tr><td>${r.date.split("-").reverse().join(".")}</td><td>${r.waist?r.waist+tr(" см"," cm"):"—"}</td><td>${r.dr!=null&&r.dr!==""?r.dr+" "+plural(+r.dr,"палец","пальца","пальцев","finger","fingers"):"—"}</td><td><button class="btn ghost small" data-del="${esc(r.date)}" aria-label="${tr("Удалить запись","Delete entry")}">×</button></td></tr>`).join("");
  return `
  <section class="stack"><h1>${tr("Прогресс","Progress")}</h1><p class="muted">${tr("Вес после родов уходит медленно и неровно, особенно при кормлении. Сантиметры талии и ширина диастаза — более честные показатели.","Weight after birth comes off slowly and unevenly, especially while breastfeeding. Waist centimetres and diastasis width are more honest measures.")}</p></section>
  <section class="stat-grid">
    <div class="stat"><b>${days.length}</b><span>${plural(days.length,"тренировка","тренировки","тренировок","workout","workouts")}</span></div>
    <div class="stat"><b>${streak}</b><span>${plural(streak,"день","дня","дней","day","days")} ${tr("подряд","in a row")}</span></div>
    <div class="stat"><b>${Math.round(mins)}</b><span>${tr("минут всего","minutes total")}</span></div>
  </section>
  <section class="card stack"><h2>${tr("Талия","Waist")}</h2>${waistChart(log)}</section>
  <section class="card stack">
    <h2>${tr("Новый замер","New measurement")}</h2>
    <p class="muted" style="font-size:14px">${tr("Раз в 2 недели, утром, на уровне пупка. Как проверять диастаз — во вкладке «Знания».","Every 2 weeks, in the morning, at navel level. How to check diastasis — see the Learn tab.")}</p>
    <form id="logForm" class="stack">
      <label class="f" for="lgDate">${tr("Дата","Date")}<input type="date" id="lgDate" value="${today()}" required></label>
      <div class="row" style="flex-wrap:nowrap">
        <label class="f" for="lgWaist" style="flex:1">${tr("Талия, см","Waist, cm")}<input type="number" id="lgWaist" inputmode="decimal" step="0.5" min="40" max="160" placeholder="${tr("напр. 82","e.g. 82")}"></label>
        <label class="f" for="lgDr" style="flex:1">${tr("Диастаз, пальцев","Diastasis, fingers")}<input type="number" id="lgDr" inputmode="decimal" step="0.5" min="0" max="8" placeholder="${tr("напр. 2","e.g. 2")}"></label>
      </div>
      <button class="btn" type="submit">${tr("Сохранить замер","Save measurement")}</button>
    </form>
    <p class="muted" style="font-size:13px">${tr("Замеры видишь только ты — партнёру они не отправляются.","Only you see your measurements — they are never shared with your partner.")}</p>
  </section>
  ${log.length?`<section class="card stack"><h2>${tr("История замеров","Measurement history")}</h2><div style="overflow-x:auto"><table class="log"><thead><tr><th>${tr("Дата","Date")}</th><th>${tr("Талия","Waist")}</th><th>${tr("Диастаз","Diastasis")}</th><th></th></tr></thead><tbody>${rows}</tbody></table></div></section>`:""}`;
}
function waistChart(log){
  const pts=log.filter(r=>r.waist).map(r=>({d:r.date,v:+r.waist}));
  if(pts.length<2) return `<p class="muted">${pts.length?tr("Нужен ещё один замер, чтобы увидеть динамику.","One more measurement is needed to see the trend."):tr("Пока нет замеров. Добавьте первый ниже — через пару месяцев здесь будет видна динамика.","No measurements yet. Add the first one below — in a couple of months you'll see the trend here.")}</p>`;
  const W=320,H=140,P={l:34,r:14,t:14,b:24};
  const vs=pts.map(p=>p.v);let mn=Math.floor(Math.min(...vs)-1),mx=Math.ceil(Math.max(...vs)+1);
  const x=i=>P.l+i*(W-P.l-P.r)/(pts.length-1), y=v=>P.t+(mx-v)*(H-P.t-P.b)/(mx-mn);
  const path=pts.map((p,i)=>(i?"L":"M")+x(i).toFixed(1)+" "+y(p.v).toFixed(1)).join(" ");
  const area=path+` L${x(pts.length-1).toFixed(1)} ${H-P.b} L${P.l} ${H-P.b} Z`;
  const diff=(pts[pts.length-1].v-pts[0].v);
  return `<p><strong>${diff<=0?"−"+Math.abs(diff).toFixed(1):"+"+diff.toFixed(1)} ${tr("см","cm")}</strong> <span class="muted">${tr("с","since")} ${pts[0].d.split("-").reverse().join(".")}</span></p>
  <svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${tr("График объёма талии","Waist chart")}">
   <line x1="${P.l}" x2="${W-P.r}" y1="${y(mx)}" y2="${y(mx)}" stroke="var(--line)"/><line x1="${P.l}" x2="${W-P.r}" y1="${y(mn)}" y2="${y(mn)}" stroke="var(--line)"/>
   <text x="${P.l-6}" y="${y(mx)+4}" text-anchor="end" font-size="11" fill="var(--muted)">${mx}</text><text x="${P.l-6}" y="${y(mn)+4}" text-anchor="end" font-size="11" fill="var(--muted)">${mn}</text>
   <path d="${area}" fill="var(--accent-soft)"/><path d="${path}" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round"/>
   ${pts.map((p,i)=>`<circle cx="${x(i)}" cy="${y(p.v)}" r="${i===pts.length-1?5:3}" fill="var(--accent)"/>`).join("")}
   <text x="${P.l}" y="${H-6}" font-size="11" fill="var(--muted)">${pts[0].d.slice(5).split("-").reverse().join(".")}</text><text x="${W-P.r}" y="${H-6}" font-size="11" text-anchor="end" fill="var(--muted)">${pts[pts.length-1].d.slice(5).split("-").reverse().join(".")}</text>
  </svg>`;
}

function viewLearn(){
  if(EN) return viewLearnEN();
  return `
  <section class="stack"><h1>Знания</h1><p class="muted">Коротко о главном. Основано на рекомендациях ACOG (2020), ВОЗ (2020) и Министерства здравоохранения Великобритании по активности после родов (2019).</p></section>
  <div class="note stop">${ICON.warn}<div><strong>Когда остановиться и обратиться к врачу</strong><ul style="margin:6px 0 0;padding-left:18px">
   <li>Кровотечение усилилось или снова стало ярко-красным</li><li>Боль, покраснение или выделения из шва (после кесарева или разрывов)</li>
   <li>Ощущение тяжести, давления или «выпадения» во влагалище</li><li>Подтекание мочи или газов при кашле, смехе, упражнениях</li>
   <li>Боль в груди, сильная одышка, головокружение, боль и отёк в икре</li><li>Боль внизу живота или в лобке, которая усиливается от упражнений</li></ul></div></div>
  <details class="k"><summary>Как проверить диастаз (самотест)</summary><div class="body">
   <p>Диастаз — расхождение прямых мышц живота по белой линии. Он есть почти у всех в конце беременности и у многих сохраняется после родов.</p>
   <ol><li>Лягте на спину, колени согнуты, стопы на полу.</li><li>Положите пальцы поперёк живота над пупком, ладонью к себе.</li><li>Слегка приподнимите голову и плечи, как будто смотрите на колени.</li><li>Почувствуйте края мышц и посчитайте, сколько пальцев помещается в щель. Проверьте также на 4 см выше и ниже пупка.</li><li>Обратите внимание на глубину: мягко ли проваливаются пальцы, или ткань упругая.</li></ol>
   <p><strong>1–2 пальца</strong> и упругая линия — норма. <strong>2,5 пальца и больше</strong>, или живот «домиком» при подъёме — диастаз; в программе тогда нет скручиваний и полных планок.</p>
   <p>Если через 6 месяцев щель не уменьшается или есть грыжа (выпячивание в пупке) — нужна консультация хирурга или реабилитолога.</p></div></details>
  <details class="k"><summary>Почему живот не уходит от качания пресса</summary><div class="body">
   <p>Живот после родов — это сочетание трёх вещей: растянутые мышцы и белая линия, ослабленная глубокая мышца живота («корсет») и жировой запас, который организм делает для кормления.</p>
   <ul><li><strong>Скручивания и подъёмы ног</strong> в первые месяцы повышают давление в животе и могут увеличить диастаз. Поэтому их нет в программе.</li>
   <li><strong>Плоский живот</strong> даёт тренировка поперечной мышцы, дыхание и тазовое дно. Именно они «стягивают» живот.</li>
   <li><strong>Локально жир не сжигается.</strong> Он уходит от общей активности, прогулок, сна и питания.</li></ul></div></details>
  <details class="k"><summary>Питание при кормлении грудью</summary><div class="body">
   <ul><li>Кормление расходует примерно 450–500 ккал в день. Жёсткие диеты снижают количество молока.</li>
   <li>Безопасный темп похудения — около 0,5 кг в неделю. Не урезайте калории в первые 6–8 недель.</li>
   <li>Белок в каждом приёме пищи: яйца, творог, курица, рыба, бобовые. Он нужен для восстановления тканей.</li>
   <li>Вода — стакан на каждое кормление.</li>
   <li>Меньше сладкого и выпечки «на бегу», больше овощей и цельных круп. Перекусы заранее: орехи, фрукты, йогурт.</li></ul></div></details>
  <details class="k"><summary>Осанка в повседневной жизни</summary><div class="body">
   <ul><li><strong>Кормление:</strong> спина на опоре, ребёнок на подушке на уровне груди, плечи опущены. Меняйте сторону.</li>
   <li><strong>Ношение ребёнка:</strong> держите ближе к центру тела, чередуйте руки, не выпячивайте бедро.</li>
   <li><strong>Подъём с пола и из кроватки:</strong> присядьте, выдохните и подтяните тазовое дно, поднимайте силой ног.</li>
   <li><strong>Автокресло и коляска:</strong> автокресло — двумя руками перед собой; ручка коляски — на уровне пояса.</li>
   <li><strong>Телефон:</strong> поднимите к глазам, не опускайте голову вниз во время кормлений.</li>
   <li><strong>Вставание с кровати</strong> (особенно после кесарева): сначала повернитесь на бок, затем оттолкнитесь руками.</li></ul></div></details>
  <details class="k"><summary>После кесарева сечения</summary><div class="body">
   <ul><li>Первые 6–8 недель: прогулки, дыхание, тазовое дно (оно тоже нагружалось во время беременности), осанка.</li>
   <li>Не поднимайте ничего тяжелее ребёнка первые 6 недель.</li>
   <li>Упражнения на четвереньках и планки — после 8–10 недель и заживления шва.</li>
   <li>Мягкий массаж вокруг рубца (после заживления, с разрешения врача) снижает спайки и онемение.</li></ul></div></details>
  <details class="k"><summary>Когда можно бегать и прыгать</summary><div class="body">
   <p>Обычно не раньше 12 недель после родов, и только если нет симптомов. Проверка готовности:</p>
   <ul><li>30 минут быстрой ходьбы без дискомфорта</li><li>10 приседаний на одной ноге с каждой стороны</li><li>20 прыжков на месте без подтекания и тяжести</li><li>Мост на одной ноге 20 раз</li></ul></div></details>
  <details class="k"><summary>Сон, гормоны и настроение</summary><div class="body">
   <ul><li>Гормон релаксин сохраняет связки мягкими до 6 месяцев после родов (дольше при кормлении). Не растягивайтесь «до упора».</li>
   <li>Недосып повышает аппетит и тягу к сладкому. Спите, когда спит ребёнок, хотя бы иногда.</li>
   <li>Пропущенная тренировка — не проблема. Лучше 10 минут через день, чем час раз в неделю.</li>
   <li>Если долго держится грусть, тревога или безразличие — это частое состояние после родов, и с ним помогает врач.</li></ul></div></details>
  <p class="muted" style="font-size:13px">Приложение не заменяет осмотр врача. Перед началом тренировок после родов получите разрешение гинеколога.</p>`;
}

function viewLearnEN(){
  return `
  <section class="stack"><h1>Learn</h1><p class="muted">The essentials, in short. Based on postpartum activity guidance from ACOG (2020), the WHO (2020) and the UK Chief Medical Officers (2019).</p></section>
  <div class="note stop">${ICON.warn}<div><strong>When to stop and see a doctor</strong><ul style="margin:6px 0 0;padding-left:18px">
   <li>Bleeding gets heavier or turns bright red again</li><li>Pain, redness or discharge from a scar (C-section or tears)</li>
   <li>A feeling of heaviness, pressure or “something coming down” in the vagina</li><li>Leaking urine or wind when coughing, laughing or exercising</li>
   <li>Chest pain, severe breathlessness, dizziness, or pain and swelling in a calf</li><li>Pain low in the belly or at the pubic bone that gets worse with exercise</li></ul></div></div>
  <details class="k"><summary>How to check for diastasis (self-test)</summary><div class="body">
   <p>Diastasis is a gap between the two halves of the rectus abdominis along the midline. Almost everyone has it at the end of pregnancy, and many still have it after birth.</p>
   <ol><li>Lie on your back, knees bent, feet on the floor.</li><li>Place your fingertips across your belly just above the navel, palm facing you.</li><li>Lift your head and shoulders slightly, as if looking at your knees.</li><li>Feel for the edges of the muscles and count how many fingers fit in the gap. Also check 4 cm above and below the navel.</li><li>Notice the depth: do your fingers sink in softly, or does the tissue feel firm?</li></ol>
   <p><strong>1–2 fingers</strong> with a firm midline is normal. <strong>2.5 fingers or more</strong>, or a belly that “domes” when you lift, is diastasis; the program then leaves out crunches and full planks.</p>
   <p>If after 6 months the gap isn't getting smaller, or there's a hernia (a bulge at the navel), see a surgeon or a physiotherapist.</p></div></details>
  <details class="k"><summary>Why crunches don't flatten the belly</summary><div class="body">
   <p>The postpartum belly is a mix of three things: stretched muscles and midline, a weakened deep core (“corset”) muscle, and a fat store the body keeps for breastfeeding.</p>
   <ul><li><strong>Crunches and leg raises</strong> in the first months raise pressure in the belly and can widen a diastasis. That's why they're not in the program.</li>
   <li><strong>A flatter belly</strong> comes from training the transverse abdominis, breathing and the pelvic floor. They are what “draws in” the belly.</li>
   <li><strong>You can't burn fat in one spot.</strong> It goes with overall activity, walks, sleep and food.</li></ul></div></details>
  <details class="k"><summary>Eating while breastfeeding</summary><div class="body">
   <ul><li>Breastfeeding uses about 450–500 kcal a day. Strict diets reduce milk supply.</li>
   <li>A safe pace of weight loss is about 0.5 kg a week. Don't cut calories in the first 6–8 weeks.</li>
   <li>Protein at every meal: eggs, cottage cheese, chicken, fish, beans. You need it to repair tissue.</li>
   <li>Water — a glass at every feed.</li>
   <li>Fewer sweets and pastries on the run, more vegetables and whole grains. Prepare snacks ahead: nuts, fruit, yoghurt.</li></ul></div></details>
  <details class="k"><summary>Posture in everyday life</summary><div class="body">
   <ul><li><strong>Feeding:</strong> back supported, baby on a pillow at breast height, shoulders down. Switch sides.</li>
   <li><strong>Carrying the baby:</strong> keep them close to the centre of your body, switch arms, don't push one hip out.</li>
   <li><strong>Lifting from the floor or the cot:</strong> squat, exhale and lift the pelvic floor, lift with your legs.</li>
   <li><strong>Car seat and stroller:</strong> carry the car seat with both hands in front of you; the stroller handle at waist height.</li>
   <li><strong>Phone:</strong> raise it to eye level, don't look down at it during feeds.</li>
   <li><strong>Getting out of bed</strong> (especially after a C-section): roll onto your side first, then push up with your arms.</li></ul></div></details>
  <details class="k"><summary>After a C-section</summary><div class="body">
   <ul><li>First 6–8 weeks: walks, breathing, pelvic floor (it was loaded during pregnancy too), posture.</li>
   <li>Don't lift anything heavier than your baby for the first 6 weeks.</li>
   <li>Exercises on all fours and planks — after 8–10 weeks and once the scar has healed.</li>
   <li>Gentle massage around the scar (once healed, with your doctor's OK) reduces adhesions and numbness.</li></ul></div></details>
  <details class="k"><summary>When can I run and jump?</summary><div class="body">
   <p>Usually not before 12 weeks after birth, and only with no symptoms. Readiness check:</p>
   <ul><li>30 minutes of brisk walking without discomfort</li><li>10 single-leg squats on each side</li><li>20 jumps on the spot without leaking or heaviness</li><li>20 single-leg bridges</li></ul></div></details>
  <details class="k"><summary>Sleep, hormones and mood</summary><div class="body">
   <ul><li>The hormone relaxin keeps ligaments loose for up to 6 months after birth (longer while breastfeeding). Don't stretch to the limit.</li>
   <li>Lack of sleep raises appetite and sugar cravings. Sleep when the baby sleeps, at least sometimes.</li>
   <li>A missed workout is not a problem. 10 minutes every other day beats an hour once a week.</li>
   <li>If sadness, anxiety or numbness lasts a long time, that's common after birth, and a doctor can help.</li></ul></div></details>
  <p class="muted" style="font-size:13px">This app doesn't replace a medical check-up. Get your gynaecologist's OK before you start exercising after birth.</p>`;
}

function viewSettings(){
  const p=S.profile;
  const opt=(name,val,label,cur)=>`<button type="button" class="opt" data-set="${name}" data-val="${val}" aria-pressed="${String(cur)===String(val)}"><b>${label}</b></button>`;
  return `
  <section class="stack"><h1>${tr("Настройки","Settings")}</h1></section>
  <div id="profileBox">${HWP.team.profileHTML()}</div>
  <section class="card stack">
    <h2>${tr("Время в день","Time per day")}</h2>
    <div class="opts two">${[10,15,20,30].map(m=>opt("minutes",m,m+tr(" минут"," minutes"),p.minutes)).join("")}</div>
  </section>
  <section class="card stack">
    <label class="f" for="setBirth">${tr("Дата родов","Birth date")}<input type="date" id="setBirth" value="${esc(p.birth||"")}" max="${today()}"></label>
    <h3>${tr("Роды","Delivery")}</h3><div class="opts two">${opt("delivery","natural",tr("Естественные","Vaginal"),p.delivery)}${opt("delivery","cs",tr("Кесарево","C-section"),p.delivery)}</div>
    <h3>${tr("Диастаз","Diastasis")}</h3><div class="opts two">${opt("dr","no",tr("Нет","No"),p.dr)}${opt("dr","yes",tr("Есть","Yes"),p.dr)}${opt("dr","unsure",tr("Не знаю","Not sure"),p.dr)}</div>
    <h3>${tr("Врач разрешил нагрузки","Cleared by a doctor")}</h3><div class="opts two">${opt("cleared","true",tr("Да","Yes"),!!p.cleared)}${opt("cleared","false",tr("Пока нет","Not yet"),!!p.cleared)}</div>
  </section>
  <section class="card stack">
    <h2>${tr("Фаза вручную","Set the phase manually")}</h2>
    <p class="muted" style="font-size:14px">${tr("Обычно фаза считается сама. Меняйте только если реабилитолог посоветовал другое.","The phase is normally worked out automatically. Only change it if a physiotherapist advised otherwise.")}</p>
    <select id="setPhase" aria-label="${tr("Фаза","Phase")}"><option value="auto">${tr("Автоматически","Automatic")}</option>${PHASES.map(x=>`<option value="${x.n}"${p.phaseOverride===x.n?" selected":""}>${x.short}: ${x.name}</option>`).join("")}</select>
  </section>
  <section class="card stack">
    <h2>${tr("Тема","Theme")}</h2>
    <div class="seg" role="group" aria-label="${tr("Тема","Theme")}">${["auto","light","dark"].map(t=>`<button type="button" data-theme-set="${t}" aria-pressed="${(p.theme||"auto")===t}">${(EN?{auto:"System",light:"Light",dark:"Dark"}:{auto:"Как в системе",light:"Светлая",dark:"Тёмная"})[t]}</button>`).join("")}</div>
  </section>
  <section class="card stack">
    <h2>${tr("Данные","Data")}</h2>
    <p class="muted" style="font-size:14px">${tr("Тренировки и замеры хранятся на этом телефоне. Если ты в паре (вкладка «Вместе»), партнёру видна только сводка: в какие дни были тренировки и серии. Замеры не отправляются.","Workouts and measurements are stored on this phone. If you're paired (Together tab), your partner only sees a summary: which days you trained and your streaks. Measurements are never sent.")}</p>
    <button class="btn ghost" id="bakBtn">${tr("Сохранить резервную копию","Save a backup")}</button>
    <button class="btn ghost" id="impBtn">${tr("Восстановить из копии…","Restore from a backup…")}</button>
    <input type="file" id="impFile" accept="application/json,.json" hidden>
    <button class="btn ghost" id="resetBtn">${tr("Пройти анкету заново","Redo the questionnaire")}</button>
    <div id="resetConfirm" hidden class="stack"><p>${tr("Тренировки и замеры сохранятся, сбросится только анкета.","Workouts and measurements are kept; only the questionnaire is reset.")}</p><div class="row"><button class="btn small" id="resetYes">${tr("Да, пройти заново","Yes, redo it")}</button><button class="btn ghost small" id="resetNo">${tr("Отмена","Cancel")}</button></div></div>
  </section>
  <button class="btn block" id="backBtn">${tr("Готово","Done")}</button>`;
}

function bindView(){
  const sb=$("#startBtn"); if(sb) sb.onclick=()=>startPlayer(today());
  app.querySelectorAll("[data-start]").forEach(b=>b.onclick=()=>startPlayer(b.dataset.start));
  const lf=$("#logForm"); if(lf) lf.onsubmit=e=>{e.preventDefault();
    const date=$("#lgDate").value, waist=$("#lgWaist").value, dr=$("#lgDr").value;
    if(!date||(!waist&&dr===""))return;
    S.log=S.log.filter(r=>r.date!==date); S.log.push({date,waist:waist?+waist:null,dr:dr===""?null:+dr}); save(); render();};
  app.querySelectorAll("[data-del]").forEach(b=>b.onclick=()=>{S.log=S.log.filter(r=>r.date!==b.dataset.del);save();render()});
  app.querySelectorAll("[data-set]").forEach(b=>b.onclick=()=>{
    let v=b.dataset.val; const k=b.dataset.set;
    if(k==="minutes")v=+v; if(k==="cleared")v=v==="true";
    S.profile[k]=v; save(); render();});
  const sbirth=$("#setBirth"); if(sbirth) sbirth.onchange=()=>{S.profile.birth=sbirth.value;save();render()};
  const sp=$("#setPhase"); if(sp) sp.onchange=()=>{if(sp.value==="auto")delete S.profile.phaseOverride;else S.profile.phaseOverride=+sp.value;save();render()};
  app.querySelectorAll("[data-theme-set]").forEach(b=>b.onclick=()=>{S.profile.theme=b.dataset.themeSet;applyTheme();save();render()});
  const rb=$("#resetBtn"); if(rb){rb.onclick=()=>{$("#resetConfirm").hidden=false;rb.hidden=true};
    $("#resetYes").onclick=()=>{const keep=S.profile.minutes;S.profile=null;S._ob={minutes:keep};save();render()};
    $("#resetNo").onclick=()=>{$("#resetConfirm").hidden=true;rb.hidden=false}}
  const bb=$("#backBtn"); if(bb) bb.onclick=()=>{S.tab="today";save();render();window.scrollTo(0,0)};
  const pb=$("#profileBox"); if(pb) HWP.team.bindProfile(pb);
  const bk=$("#bakBtn"); if(bk) bk.onclick=backup;
  const ib=$("#impBtn"); if(ib){ib.onclick=()=>$("#impFile").click();$("#impFile").onchange=e=>{if(e.target.files[0])restore(e.target.files[0])}}
}
/* backup = a .json file saved to iCloud Drive / Files (or sent to yourself) */
async function backup(){
  const name=`mom-tone-backup-${today()}.json`;
  const file=new File([JSON.stringify(S,null,2)],name,{type:"application/json"});
  if(navigator.canShare&&navigator.canShare({files:[file]})){try{await navigator.share({files:[file],title:name})}catch(e){if(e.name!=="AbortError")alert(e.message);return}}
  else{const a=document.createElement("a");a.href=URL.createObjectURL(file);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
}
function restore(file){
  file.text().then(text=>{const b=JSON.parse(text);
    if(!b||typeof b.done!=="object"||!Array.isArray(b.log))throw new Error(tr("Это не файл резервной копии","Not a backup file"));
    if(!confirm(tr(`Заменить все данные этой копией (${Object.keys(b.done).length} тренировок, ${b.log.length} замеров)?`,`Replace all data with this backup (${Object.keys(b.done).length} workouts, ${b.log.length} measurements)?`)))return;
    S=Object.assign({},DEFAULT,b);S.tab="today";save();applyTheme();render();
  }).catch(e=>alert(tr("Не получилось: ","Failed: ")+e.message));
}
{const lbl={today:tr("Сегодня","Today"),plan:tr("Программа","Program"),progress:tr("Прогресс","Progress"),learn:tr("Знания","Learn"),together:HWP.team.label()};
 tabs.querySelectorAll(".tab").forEach(b=>{b.lastChild.textContent=lbl[b.dataset.tab]})}
tabs.querySelectorAll(".tab").forEach(b=>b.onclick=()=>{S.tab=b.dataset.tab;save();render();window.scrollTo(0,0)});
function applyTheme(){const t=S.profile&&S.profile.theme;if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t);else document.documentElement.removeAttribute("data-theme")}

/* ---------- onboarding ---------- */
// The start screen already asked language and name, so go straight to the questions.
let OB=S._ob||{minutes:"15"}; let obStep=1;
const STEPS=[
 {k:"intro"},
 {k:"birth",q:tr("Когда были роды?","When was the birth?"),hint:tr("От этого зависит, какие упражнения уже безопасны.","This decides which exercises are already safe.")},
 {k:"delivery",q:tr("Как прошли роды?","How did you give birth?"),opts:EN?[["natural","Vaginal birth","Including tears or an episiotomy"],["cs","C-section","Phases shift by about 2 weeks"]]:[["natural","Естественные","В том числе с разрывами или эпизиотомией"],["cs","Кесарево сечение","Фазы сдвинутся примерно на 2 недели"]]},
 {k:"dr",q:tr("Есть ли диастаз?","Do you have diastasis?"),hint:tr("Не знаете — выберите «Не знаю», программа будет бережной. Самотест есть во вкладке «Знания».","If you don't know, choose “Not sure” and the program stays gentle. There's a self-test in the Learn tab."),opts:EN?[["no","No","A doctor checked, or the gap is under 2 fingers"],["yes","Yes","2 fingers or more, or the belly domes"],["unsure","Not sure","We'll assume yes until you check"]]:[["no","Нет","Врач проверял, или щель меньше 2 пальцев"],["yes","Есть","2 пальца и больше, или живот «домиком»"],["unsure","Не знаю","Будем считать, что есть, пока не проверите"]]},
 {k:"symptoms",q:tr("Бывает ли что-то из этого?","Do you have any of these?"),hint:tr("Можно выбрать несколько. Это частые и решаемые вещи.","You can pick several. These are common and treatable."),multi:true,opts:EN?[["leak","Leaking urine","When coughing, sneezing, laughing"],["heavy","Heaviness down below","A feeling of pressure or “something coming down”"],["pain","Pain","Lower back, pubic bone, scar or lower belly"],["none","None of these",""]]:[["leak","Подтекание мочи","При кашле, чихании, смехе"],["heavy","Тяжесть внизу","Ощущение давления или «выпадения»"],["pain","Боль","В пояснице, лобке, шве или внизу живота"],["none","Ничего из этого",""]]},
 {k:"cleared",q:tr("Врач уже разрешил нагрузки?","Has a doctor cleared you for exercise?"),hint:tr("Обычно это осмотр на 6-й неделе после родов.","Usually at the 6-week postnatal check."),opts:EN?[["true","Yes","Ready for the main phases"],["false","Not yet","We stay with gentle exercises"]]:[["true","Да","Можно переходить к основным фазам"],["false","Пока нет","Остаёмся на бережных упражнениях"]]},
 {k:"minutes",q:tr("Сколько времени в день есть на тренировку?","How much time a day do you have?"),hint:tr("Можно поменять в любой момент в настройках.","You can change this any time in Settings."),opts:EN?[["10","10 minutes","The minimum, but every day"],["15","15 minutes","Recommended: works well with a baby"],["20","20 minutes","A good pace"],["30","30 minutes","If you have help with the baby"]]:[["10","10 минут","Минимум, но каждый день"],["15","15 минут","Рекомендуем: оптимально с малышом"],["20","20 минут","Хороший темп"],["30","30 минут","Если есть помощь с ребёнком"]]}
];
function renderOnboarding(){
  OB=S._ob||OB;
  const st=STEPS[obStep];
  const pct=Math.round(obStep/(STEPS.length-1)*100);
  let inner="";
  if(st.k==="intro"){
    inner=`<div class="stack-l" style="padding-top:24px">
      <div class="seg" role="group" aria-label="Язык / Language">${["ru","en"].map(l=>`<button type="button" data-lang="${l}" aria-pressed="${HWP.lang===l}">${l==="ru"?"Русский":"English"}</button>`).join("")}</div>
      <div class="stack"><span class="eyebrow">${NAME()?esc(NAME())+tr(", это для тебя",", this is for you"):tr("Это для тебя","This is for you")}</span><h1 style="font-size:30px">${tr("Мамин тонус","Mom's Tone")}</h1>
      <p>${tr("Тренировки для восстановления после родов: ровная осанка, подтянутый живот и тонус всего тела. Короткие, дома, без инвентаря.","Postpartum recovery workouts: straight posture, a firmer belly and full-body tone. Short, at home, no equipment.")}</p></div>
      ${NAME()?"":`<label class="f" for="obName">${tr("Как тебя зовут?","What's your name?")}<input type="text" id="obName" maxlength="30" autocomplete="given-name" style="font:inherit;font-size:16px;padding:12px 14px;border-radius:14px;border:1px solid var(--line);background:var(--surface);color:var(--fg)"></label>`}
      <div class="card stack">
        <div class="ex"><div class="n">1</div><div class="t"><b>${tr("Осанка","Posture")}</b><span>${tr("Плечи, шея и спина после кормлений и ношения малыша","Shoulders, neck and back after feeding and carrying the baby")}</span></div><div class="d"></div></div>
        <div class="ex"><div class="n">2</div><div class="t"><b>${tr("Живот","Belly")}</b><span>${tr("Глубокие мышцы, тазовое дно и диастаз. Без вредных скручиваний","Deep core, pelvic floor and diastasis. No harmful crunches")}</span></div><div class="d"></div></div>
        <div class="ex"><div class="n">3</div><div class="t"><b>${tr("Тонус","Tone")}</b><span>${tr("Ноги, ягодицы, руки — постепенно, по фазам восстановления","Legs, glutes, arms — step by step, following the recovery phases")}</span></div><div class="d"></div></div>
      </div>
      <p class="muted" style="font-size:14px">${tr("Анимированная фигурка показывает, как делать каждое упражнение, а подсказки подскажут, когда вдох и выдох. Ответь на 6 коротких вопросов, и программа подстроится под твоё восстановление.","An animated figure shows how to do each exercise, and the captions tell you when to breathe in and out. Answer 6 short questions and the program adapts to your recovery.")}</p>
      <button class="btn block" id="obNext">${tr("Начать","Start")}</button></div>`;
  } else {
    let field="";
    if(st.k==="birth") field=`<label class="f" for="obBirth">${tr("Дата родов","Birth date")}<input type="date" id="obBirth" value="${esc(OB.birth||"")}" max="${today()}"></label>`;
    else field=`<div class="opts">${st.opts.map(([v,l,s])=>{const cur=st.multi?(OB[st.k]||[]).includes(v):String(OB[st.k])===v;return `<button type="button" class="opt" data-ob="${v}" aria-pressed="${cur}"><b>${l}</b>${s?`<span>${s}</span>`:""}</button>`}).join("")}</div>`;
    const ready=st.k==="birth"?!!OB.birth:st.multi?(OB[st.k]||[]).length>0:OB[st.k]!==undefined;
    inner=`<div class="stack-l" style="padding-top:20px">
      <div class="progress" aria-hidden="true"><i style="width:${pct}%"></i></div>
      <div class="stack"><span class="eyebrow">${tr("Мамин тонус","Mom's Tone")} · ${tr("вопрос","question")} ${obStep} ${tr("из","of")} ${STEPS.length-1}</span><h1>${esc(st.q)}</h1>${st.hint?`<p class="muted">${esc(st.hint)}</p>`:""}${obStep===1?`<p class="muted small">${tr("Ответь на 6 коротких вопросов, и программа подстроится под твоё восстановление.","Answer 6 short questions and the program will fit your recovery.")}</p>`:""}</div>
      ${field}
      ${st.k==="symptoms"&&OB.symptoms&&OB.symptoms.length&&!OB.symptoms.includes("none")?`<div class="note warn">${ICON.info}<p>${tr("Это встречается у многих после родов. Программа сделает упор на тазовое дно и не даст нагрузку, которая усиливает симптомы. Стоит обсудить с гинекологом.","This happens to many people after birth. The program will focus on the pelvic floor and avoid load that makes symptoms worse. It's worth discussing with a gynaecologist.")}</p></div>`:""}
      <div class="row" style="flex-wrap:nowrap"><button class="btn ghost" id="obBack">${tr("Назад","Back")}</button><button class="btn" style="flex:1" id="obNext"${ready?"":" disabled"}>${obStep===STEPS.length-1?tr("Готово","Done"):tr("Дальше","Next")}</button></div>
    </div>`;
  }
  app.innerHTML=inner;
  app.querySelectorAll("[data-lang]").forEach(b=>b.onclick=()=>{HWP.save({lang:b.dataset.lang});location.reload()});
  const nx=$("#obNext"); if(nx) nx.onclick=()=>{
    const on=$("#obName"); if(on&&on.value.trim()) HWP.save({name:on.value.trim()});
    if(obStep===STEPS.length-1){
      HWP.save({setupDone:true});
      S.profile={birth:OB.birth,delivery:OB.delivery,dr:OB.dr,symptoms:OB.symptoms||[],cleared:OB.cleared==="true"||OB.cleared===true,minutes:+OB.minutes||15,theme:"auto"};
      delete S._ob; S.tab="today"; save(); applyTheme(); render(); window.scrollTo(0,0); return;
    }
    obStep++; S._ob=OB; save(); renderOnboarding(); window.scrollTo(0,0);
  };
  const bk=$("#obBack"); if(bk) bk.onclick=()=>{ if(obStep<=1){HWP.save({setupDone:false});location.href=HWP.ROOT;return} obStep--;renderOnboarding()};
  const bi=$("#obBirth"); if(bi) bi.oninput=()=>{OB.birth=bi.value;S._ob=OB;save();$("#obNext").disabled=!bi.value};
  app.querySelectorAll("[data-ob]").forEach(b=>b.onclick=()=>{
    const v=b.dataset.ob;
    if(st.multi){let a=OB[st.k]||[]; if(v==="none")a=a.includes("none")?[]:["none"]; else {a=a.filter(x=>x!=="none"); a=a.includes(v)?a.filter(x=>x!==v):a.concat(v)} OB[st.k]=a;}
    else OB[st.k]=v;
    S._ob=OB; save(); renderOnboarding();
  });
}

/* ---------- workout player ---------- */
let P=null, wakeLock=null, actx=null;
function beep(f,len){try{actx=actx||new (window.AudioContext||window.webkitAudioContext)();const o=actx.createOscillator(),g=actx.createGain();o.frequency.value=f||880;g.gain.value=.08;o.connect(g);g.connect(actx.destination);o.start();o.stop(actx.currentTime+(len||.15))}catch(e){}}
function buildSteps(wk){
  const steps=[];
  wk.items.forEach((it,idx)=>{const e=byId[it.id];
    const sides=e.side?[tr("Правая сторона","Right side"),tr("Левая сторона","Left side")]:[null];
    for(let s=1;s<=it.sets;s++){
      sides.forEach((side,si)=>{
        steps.push({type:"work",e,set:s,sets:it.sets,side,idx,dur:e.mode==="time"?e.work:null});
        const lastSide=si===sides.length-1;
        if(!lastSide) steps.push({type:"rest",dur:5,label:tr("Смена стороны","Switch sides"),e,idx});
        else if(s<it.sets&&e.rest) steps.push({type:"rest",dur:e.rest,label:tr("Отдых","Rest"),e,idx});
      });
    }
    if(idx<wk.items.length-1) steps.push({type:"rest",dur:15,label:tr("Следующее упражнение","Next exercise"),e:byId[wk.items[idx+1].id],idx:idx+1,nextUp:true});
  });
  return steps;
}
function startPlayer(dateStr){
  const wk=buildWorkout(dateStr);
  P={wk,steps:buildSteps(wk),i:0,left:0,running:false,t0:Date.now(),date:dateStr,tick:null,finished:false};
  P.left=P.steps[0].dur||0;
  const el=document.createElement("div"); el.className="player"; el.id="player"; el.setAttribute("role","dialog"); el.setAttribute("aria-modal","true"); el.setAttribute("aria-label",tr("Тренировка","Workout"));
  document.body.appendChild(el); document.body.style.overflow="hidden";
  try{navigator.wakeLock&&navigator.wakeLock.request("screen").then(l=>wakeLock=l).catch(()=>{})}catch(e){}
  beep(660,.05);
  if(P.steps[0].dur) P.running=true;
  loop(); renderPlayer();
}
function loop(){clearInterval(P&&P.tick);if(!P)return;let last=Date.now();P.tick=setInterval(()=>{const now=Date.now(),dt=(now-last)/1000;last=now;
  if(!P.running||P.finished)return; const st=P.steps[P.i]; if(!st.dur)return;
  const before=Math.ceil(P.left); P.left-=dt; const after=Math.ceil(P.left);
  if(after!==before&&after<=3&&after>0)beep(520,.08);
  if(P.left<=0){next(true)}else updateTimer()},200)}
function next(auto){
  if(P.i>=P.steps.length-1){finish();return}
  P.i++; const st=P.steps[P.i]; P.left=st.dur||0; P.running=!!st.dur; beep(st.type==="work"?880:440,.15); renderPlayer();
}
function prev(){ // go to start of previous work step
  let j=P.i-1; while(j>0&&P.steps[j].type!=="work")j--; P.i=Math.max(0,j); const st=P.steps[P.i]; P.left=st.dur||0; P.running=!!st.dur; renderPlayer();
}
function finish(){
  P.finished=true;
  const mins=Math.max(1,Math.round((Date.now()-P.t0)/60000));
  S.done[P.date]={min:mins,focus:P.wk.focus,at:new Date().toISOString()}; save();
  beep(990,.25);
  const el=$("#player");
  el.className="player";
  el.innerHTML=`<div class="wrap" style="justify-content:center;text-align:center;gap:22px">
   <span class="eyebrow">${tr("Тренировка завершена","Workout complete")}</span><h1 style="font-size:30px">${tr("Готово","Done")}${NAME()?", "+esc(NAME()):""}! ${tr("Ты молодец.","Well done.")}</h1>
   <p class="muted">${mins} ${plural(mins,"минута","минуты","минут","minute","minutes")} · ${esc(FOCUS_NAME[P.wk.focus])}</p>
   <div class="note sage" style="text-align:left">${ICON.check}<p>${tr("Выпей стакан воды. Если что-то тянуло или болело, загляни во «Знания» → «Когда остановиться».","Drink a glass of water. If anything pulled or hurt, check Learn → When to stop.")}</p></div>
   <button class="btn block" id="pDone">${tr("Закрыть","Close")}</button></div>`;
  $("#pDone").onclick=closePlayer;
}
function closePlayer(){clearInterval(P&&P.tick);P=null;const el=$("#player");if(el)el.remove();document.body.style.overflow="";try{wakeLock&&wakeLock.release()}catch(e){}wakeLock=null;render()}
function updateTimer(){const t=$("#pTime");if(t)t.textContent=fmtClock(P.left);const r=$("#pRing");if(r){const st=P.steps[P.i];const frac=st.dur?Math.max(0,P.left)/st.dur:1;r.setAttribute("stroke-dashoffset",String(628*(1-frac)))}}
function renderPlayer(){
  const el=$("#player"); if(!el||!P)return;
  const st=P.steps[P.i]; const e=st.e; const total=P.wk.items.length;
  const pct=Math.round(P.i/(P.steps.length-1)*100);
  el.className="player"+(st.type==="rest"?" rest":"");
  let center;
  if(st.type==="rest"){
    center=`<div class="stack" style="text-align:center"><span class="eyebrow">${esc(st.label)}</span>
      <div class="ring"><svg viewBox="0 0 220 220" aria-hidden="true"><circle cx="110" cy="110" r="100" fill="none" stroke="var(--line)" stroke-width="8"/><circle id="pRing" cx="110" cy="110" r="100" fill="none" stroke="var(--sage)" stroke-width="8" stroke-linecap="round" stroke-dasharray="628" stroke-dashoffset="0"/></svg><div class="timer" id="pTime">${fmtClock(P.left)}</div></div>
      ${st.nextUp?`<p class="muted">${tr("Далее","Next")}</p><h2>${esc(e.name)}</h2>${mediaHTML(e.id,true)}`:`<p class="muted">${tr("Дышите спокойно","Breathe calmly")}</p>`}</div>`;
  } else {
    center=`<div class="stack"><div class="row"><span class="chip accent">${esc(CAT_NAME[e.cat])}</span><span class="chip">${tr("Подход","Set")} ${st.set} ${tr("из","of")} ${st.sets}</span>${st.side?`<span class="chip">${esc(st.side)}</span>`:""}</div>
      <h1>${esc(e.name)}</h1><p class="muted">${esc(e.sub)}</p></div>
      ${mediaHTML(e.id)}
      ${st.dur?`<div class="ring"><svg viewBox="0 0 220 220" aria-hidden="true"><circle cx="110" cy="110" r="100" fill="none" stroke="var(--line)" stroke-width="8"/><circle id="pRing" cx="110" cy="110" r="100" fill="none" stroke="var(--accent)" stroke-width="8" stroke-linecap="round" stroke-dasharray="628" stroke-dashoffset="0"/></svg><div class="timer" id="pTime">${fmtClock(P.left)}</div></div>`
             :`<div class="card" style="text-align:center"><div class="timer" style="font-size:56px">${e.reps}</div><p class="muted">${plural(e.reps,"повтор","повтора","повторов","rep","reps")}${st.side?tr(" на эту сторону"," on this side"):""}, ${tr("медленно","slowly")}</p></div>`}
      <div class="card"><ol class="cues">${e.cues.map(c=>`<li>${esc(c)}</li>`).join("")}</ol></div>`;
  }
  const mainBtn=st.dur?`<button class="btn" id="pMain">${P.running?ICON.pause+tr(" Пауза"," Pause"):ICON.play+tr(" Продолжить"," Resume")}</button>`:`<button class="btn" id="pMain">${ICON.check} ${tr("Сделано","Done")}</button>`;
  el.innerHTML=`<div class="wrap">
    <div class="row" style="justify-content:space-between;flex-wrap:nowrap"><span class="eyebrow">${tr("Упражнение","Exercise")} ${Math.min(st.idx+1,total)} ${tr("из","of")} ${total}</span><button class="icon-btn" id="pClose" aria-label="${tr("Закрыть тренировку","Close workout")}" style="width:44px;min-height:44px">${ICON.close}</button></div>
    <div class="progress" aria-hidden="true"><i style="width:${pct}%"></i></div>
    ${center}
    <div id="pExit" hidden class="note warn">${ICON.info}<div class="stack" style="gap:8px"><p>${tr("Закончить тренировку? Прогресс этой сессии не сохранится.","End the workout? This session won't be saved.")}</p><div class="row"><button class="btn small" id="pExitYes">${tr("Закончить","End")}</button><button class="btn ghost small" id="pExitNo">${tr("Продолжить","Keep going")}</button></div></div></div>
    <div class="ctrl"><button class="icon-btn" id="pPrev" aria-label="${tr("Назад","Back")}">${ICON.prev}</button>${mainBtn}<button class="icon-btn" id="pNext" aria-label="${tr("Пропустить","Skip")}">${ICON.next}</button></div>
  </div>`;
  updateTimer();
  $("#pMain").onclick=()=>{ if(st.dur){P.running=!P.running;renderPlayer()} else next() };
  $("#pNext").onclick=()=>next();
  $("#pPrev").onclick=prev;
  $("#pClose").onclick=()=>{$("#pExit").hidden=false;P.running=false;};
  $("#pExitNo").onclick=()=>{$("#pExit").hidden=true;if(P.steps[P.i].dur)P.running=true;};
  $("#pExitYes").onclick=closePlayer;
}

/* ---------- animated exercise figures ----------
 Side/front-view figure drawn from joints: H head, N shoulders, P pelvis, C spine bend,
 E1/W1 near elbow/wrist, K1/F1 near knee/ankle, E2/W2/K2/F2 far limbs (lighter). Pose A ↔ B loop. */
const BASE={
 supine:{H:[30,94],N:[42,98],P:[80,98],E1:[58,101],W1:[74,102],K1:[100,78],F1:[118,102]},
 quad:{H:[48,60],N:[60,66],P:[110,66],E1:[60,84],W1:[60,103],K1:[110,103],F1:[140,103]},
 prone:{H:[32,95],N:[44,99],P:[84,100],E1:[28,100],W1:[12,101],K1:[108,101],F1:[132,102]},
 side:{H:[30,91],N:[42,96],P:[84,96],E1:[56,102],W1:[70,103],K1:[104,100],F1:[124,103]},
 seat:{H:[100,30],N:[100,40],P:[100,74],E1:[104,58],W1:[88,70],K1:[76,76],F1:[76,103]},
 stand:{H:[100,16],N:[100,26],P:[100,60],E1:[100,44],W1:[100,62],K1:[100,82],F1:[100,103]},
 front:{H:[100,16],N:[100,26],P:[100,60],E1:[90,44],W1:[88,62],E2:[110,44],W2:[112,62],K1:[94,82],F1:[92,103],K2:[106,82],F2:[108,103]},
 none:{}
};
const FIG={
 b360:{b:"supine",a:{E1:[52,92],W1:[62,94]},z:{E1:[52,91],W1:[62,93],N:[42,97]},hl:"belly",dur:4500},
 kegel:{b:"supine",hl:"pelvis",dur:3000},
 tva:{b:"supine",hl:"belly",dur:3500},
 tilt:{b:"supine",z:{P:[80,96],K1:[101,76]},hl:"back"},
 heel:{b:"supine",a:{K2:[100,78],F2:[118,102]},z:{K1:[114,96],F1:[140,102]},hl:"belly"},
 bridge:{b:"supine",z:{P:[86,80],K1:[106,74]},hl:"glute"},
 march:{b:"supine",a:{K2:[100,78],F2:[118,102]},z:{K1:[82,74],F1:[102,72]},hl:"belly"},
 deadbug1:{b:"supine",a:{K1:[82,74],F1:[102,72],K2:[82,74],F2:[102,72],E1:[42,79],W1:[42,60],E2:[42,79],W2:[42,60]},z:{K1:[104,94],F1:[128,100]},hl:"belly",dur:3500},
 deadbug2:{b:"supine",a:{K1:[82,74],F1:[102,72],K2:[82,74],F2:[102,72],E1:[42,79],W1:[42,60],E2:[42,79],W2:[42,60]},z:{K1:[104,94],F1:[128,100],E1:[24,94],W1:[8,98]},hl:"belly",dur:3500},
 birddog:{b:"quad",a:{E2:[60,84],W2:[60,103],K2:[110,103],F2:[140,103]},z:{E1:[40,62],W1:[20,60],K2:[134,64],F2:[158,62]},hl:"belly",dur:3500},
 sideplankk:{b:"none",a:{H:[34,90],N:[44,96],E1:[44,103],W1:[62,103],P:[84,100],K1:[106,101],F1:[126,102],E2:[62,92],W2:[78,96]},z:{H:[36,74],N:[44,82],P:[80,92],K1:[108,101],F1:[126,102],E2:[60,80],W2:[78,88]},hl:"belly"},
 plankwall:{b:"none",a:{H:[30,48],N:[40,54],E1:[40,70],W1:[22,70],P:[88,78],K1:[114,91],F1:[140,103]},z:{P:[88,77]},hl:"belly",props:["table"],dur:4000},
 plankknee:{b:"none",a:{H:[38,82],N:[50,86],E1:[50,103],W1:[30,103],P:[100,92],K1:[130,103],F1:[152,92]},z:{P:[100,91]},hl:"belly",dur:4000},
 plank:{b:"none",a:{H:[38,82],N:[50,86],E1:[50,103],W1:[30,103],P:[100,90],K1:[128,96],F1:[156,102]},z:{P:[100,89]},hl:"belly",dur:4000},
 bridge1:{b:"supine",a:{K1:[102,86],F1:[124,76],K2:[100,78],F2:[118,102]},z:{P:[86,80],K1:[108,72],F1:[130,62],K2:[106,74],F2:[118,102]},hl:"glute"},
 chintuck:{b:"seat",z:{H:[105,31]},hl:"neck",props:["chair"]},
 scap:{b:"seat",a:{N:[97,42],H:[95,32],E1:[100,60]},z:{N:[102,40],H:[101,30],E1:[110,58],W1:[94,70]},hl:"back",props:["chair"]},
 catcow:{b:"quad",a:{C:[85,54],H:[50,74]},z:{C:[85,76],H:[46,54]},hl:"back",dur:4000},
 openbook:{b:"side",a:{E2:[56,102],W2:[70,103]},z:{E1:[40,80],W1:[30,62]},hl:"chest",dur:4000},
 doorway:{b:"front",a:{E1:[78,26],W1:[78,6],E2:[122,26],W2:[122,6]},z:{N:[100,27]},hl:"chest",props:["door"],dur:4000},
 wallangel:{b:"front",a:{E1:[80,40],W1:[78,22],E2:[120,40],W2:[122,22]},z:{E1:[86,10],W1:[82,-6],E2:[114,10],W2:[118,-6]},hl:"back",dur:3500},
 pullapart:{b:"front",a:{E1:[90,38],W1:[96,34],E2:[110,38],W2:[104,34]},z:{E1:[80,30],W1:[60,30],E2:[120,30],W2:[140,30]},hl:"back",props:["band"]},
 ytw:{b:"prone",z:{E1:[28,92],W1:[12,86],H:[32,93]},hl:"back"},
 row:{b:"none",a:{F1:[110,103],K1:[104,82],P:[112,62],N:[76,46],H:[66,42],E1:[76,64],W1:[76,82]},z:{E1:[94,50],W1:[86,66]},hl:"back",props:["weight"]},
 clam:{b:"side",a:{K2:[104,100],F2:[124,103]},z:{K1:[100,80]},hl:"glute"},
 sidelift:{b:"side",a:{K1:[108,98],F1:[132,100],K2:[108,98],F2:[132,100]},z:{K1:[106,86],F1:[128,74]},hl:"glute"},
 sitstand:{b:"none",a:{P:[118,76],K1:[94,78],F1:[94,103],N:[108,42],H:[102,33],E1:[100,58],W1:[86,60]},z:{P:[100,60],K1:[98,82],F1:[94,103],N:[100,26],H:[98,16],E1:[94,44],W1:[80,44]},hl:"glute",props:["chair2"],dur:3500},
 squat:{b:"stand",a:{E1:[94,44],W1:[80,44]},z:{P:[116,80],K1:[94,80],F1:[100,103],N:[100,50],H:[94,41],E1:[86,60],W1:[72,60]},hl:"glute",dur:3500},
 lunge:{b:"stand",a:{E1:[84,46],W1:[66,62]},z:{P:[100,72],N:[100,38],H:[100,28],E1:[84,56],W1:[66,64],K1:[80,82],F1:[82,103],K2:[108,100],F2:[128,103]},hl:"glute",props:["post"],dur:3500},
 pushwall:{b:"none",a:{H:[64,40],N:[70,48],E1:[56,50],W1:[42,48],P:[90,76],K1:[100,90],F1:[110,103]},z:{H:[52,42],N:[58,52],E1:[62,64],W1:[42,48],P:[84,78]},hl:"chest",props:["wall"]},
 pushtable:{b:"none",a:{H:[56,36],N:[66,42],E1:[56,56],W1:[46,70],P:[108,72],K1:[130,88],F1:[152,103]},z:{H:[48,50],N:[56,56],E1:[66,64],W1:[46,70],P:[104,80]},hl:"chest",props:["table"]},
 calf:{b:"stand",a:{E1:[84,46],W1:[66,62]},z:{H:[100,10],N:[100,20],P:[100,54],K1:[100,76],F1:[100,98],E1:[84,40],W1:[66,58]},props:["post"],dur:2500},
 sumo:{b:"front",a:{K1:[84,82],F1:[76,103],K2:[116,82],F2:[124,103],E1:[92,42],W1:[100,50],E2:[108,42],W2:[100,50]},z:{P:[100,74],N:[100,40],H:[100,30],K1:[78,84],F1:[76,103],K2:[122,84],F2:[124,103],E1:[92,56],W1:[100,64],E2:[108,56],W2:[100,64]},hl:"glute",dur:4000},
 stepup:{b:"none",a:{P:[124,60],N:[124,26],H:[124,16],K1:[104,72],F1:[100,88],K2:[124,82],F2:[124,103],E1:[124,44],W1:[124,62]},z:{P:[100,44],N:[100,10],H:[100,0],K1:[100,66],F1:[100,88],K2:[106,66],F2:[114,82],E1:[100,28],W1:[100,46]},hl:"glute",props:["step"],dur:3500},
 child:{b:"none",a:{H:[58,98],N:[72,96],P:[122,92],K1:[98,103],F1:[128,103],E1:[52,101],W1:[34,102]},z:{P:[122,89],N:[72,93]},hl:"back",dur:4500},
 neck:{b:"front",z:{H:[107,18]},hl:"neck",dur:4000},
 hipflex:{b:"none",a:{F1:[74,103],K1:[76,80],P:[100,72],K2:[120,103],F2:[144,100],N:[100,38],H:[100,28],E1:[90,56],W1:[78,76]},z:{P:[94,74],N:[95,40],H:[95,30],E1:[86,58],W1:[76,78]},hl:"pelvis",dur:4000}
};
const FAR_DEF={E2:"E1",W2:"W1",K2:"K1",F2:"F1"};
function poseOf(def,which){
  const p=Object.assign({},BASE[def.b]||{},def.a||{});
  if(which==="z")Object.assign(p,def.z||{});
  for(const k in FAR_DEF){if(!p[k])p[k]=p[FAR_DEF[k]]}
  if(!p.C)p.C=[(p.N[0]+p.P[0])/2,(p.N[1]+p.P[1])/2];
  return p;
}
const PROPS={
 chair:'<path d="M90 76H116M116 76V44M92 76V104M114 76V104"/>',
 chair2:'<path d="M106 78H132M132 78V46M108 78V104M130 78V104"/>',
 table:'<path d="M4 70H50M10 70V104M44 70V104"/>',
 wall:'<path d="M40 -10V104"/>',
 door:'<path d="M72 104V-6H128V104"/>',
 post:'<path d="M58 62H70M64 62V104"/>',
 step:'<rect x="70" y="88" width="42" height="16" rx="2" fill="none"/>'
};
const LBL={
 b360:["Выдох: живот мягко втягивается","Вдох: рёбра и живот расширяются"],
 kegel:["Вдох: расслабить","Выдох: сжать и подтянуть тазовое дно"],
 tva:["Вдох: живот расслаблен","Выдох: пупок к позвоночнику, держать 5 сек"],
 tilt:["Вдох: таз нейтрально","Выдох: поясница мягко к полу"],
 heel:["Колени согнуты, пресс включён","Выдох: пятка скользит вперёд"],
 bridge:["Вдох: лёжа, стопы на полу","Выдох: таз вверх, сжать ягодицы"],
 march:["Пресс включён","Выдох: колено вверх"],
 deadbug1:["Ноги под 90°, поясница прижата","Выдох: пятка тянется к полу"],
 deadbug2:["Руки и ноги вверх","Выдох: рука и нога вытягиваются"],
 birddog:["На четвереньках, спина прямая","Выдох: рука и нога в линию, держать 2 сек"],
 sideplankk:["Лёжа на боку, опора на локоть","Выдох: таз вверх"],
 plankwall:["Тело — прямая линия","Дышите ровно, живот подтянут"],
 plankknee:["Колени на полу, тело прямое","Дышите ровно, не прогибайтесь"],
 plank:["Прямая линия от пяток до макушки","Дышите ровно, не прогибайтесь"],
 bridge1:["Одна нога вытянута","Выдох: таз вверх на одной ноге"],
 chintuck:["Голова чуть вперёд","Подбородок назад, держать 3 сек"],
 scap:["Плечи округлены","Лопатки назад и вниз, держать 3 сек"],
 catcow:["Выдох: спина круглая, живот подтянут","Вдох: мягкий прогиб, взгляд вперёд"],
 openbook:["Лёжа на боку, руки вместе","Вдох: верхняя рука раскрывается назад"],
 doorway:["Предплечья на косяках","Грудь вперёд, растяжение в груди"],
 wallangel:["Руки буквой W у стены","Скользить руками вверх, не отрывая"],
 pullapart:["Руки перед грудью","Развести руки, свести лопатки"],
 ytw:["Лёжа на животе","Руки вверх, лопатки сведены"],
 row:["Наклон, спина прямая","Выдох: локти назад, лопатки вместе"],
 clam:["Лёжа на боку, колени вместе","Выдох: верхнее колено вверх"],
 sidelift:["Лёжа на боку, нога прямая","Выдох: поднять ногу"],
 sitstand:["Сидя на краю стула","Выдох: встать, сжать ягодицы"],
 squat:["Стоя, стопы на ширине плеч","Таз назад и вниз, грудь раскрыта"],
 lunge:["Стоя, рука на опоре","Шаг назад и вниз"],
 pushwall:["Руки на стене, тело прямое","Согнуть локти, грудь к стене"],
 pushtable:["Руки на краю стола","Согнуть локти, грудь к столу"],
 calf:["Стоя у опоры","Подняться на носки"],
 sumo:["Широкая стойка, носки наружу","Вниз, колени смотрят наружу"],
 stepup:["Нога на ступеньке","Выдох: встать на ступеньку"],
 child:["Выдох: расслабиться","Вдох: дышать в спину"],
 neck:["Голова прямо","Ухо к плечу, плечо вниз"],
 hipflex:["Полувыпад","Таз вперёд: растяжение спереди бедра"]
};
if(EN) Object.assign(LBL,window.PP_EN.LBL);
const LYING=new Set(["supine","prone","side","quad"]);
const LYING_IDS=new Set(["sideplankk","plankknee","plank","child"]);
function figSVG(id,cls){
  const def=FIG[id]; if(!def)return "";
  if(!def._a){def._a=poseOf(def,"a");def._z=poseOf(def,"z")}
  const A=def._a,Z=def._z;
  const props=(def.props||[]).filter(p=>PROPS[p]).map(p=>PROPS[p]).join("");
  const PT={chair:44,chair2:46,table:70,wall:-10,door:-6,post:62,step:88};
  let top=Math.min(...[A,Z].flatMap(p=>Object.keys(p).map(k=>p[k][1]-(k==="H"?14:6))),...(def.props||[]).map(p=>PT[p]??104));
  top=Math.min(Math.floor(top)-4,56);
  const mat=(LYING.has(def.b)||LYING_IDS.has(id))?'<rect x="4" y="104" width="192" height="4" rx="2" fill="var(--mat)"/>':'';
  // motion arrow for the joint that moves most
  let arrow="";
  if(cls!=="mini"){
    let best=null,bd=0;
    for(const k of ["W1","F1","K1","E1","P","H","N","W2","F2","K2"]){const d=Math.hypot(Z[k][0]-A[k][0],Z[k][1]-A[k][1]);if(d>bd){bd=d;best=k}}
    if(best&&bd>=7){
      const a=A[best],z=Z[best],mx=(a[0]+z[0])/2,my=(a[1]+z[1])/2,dx=z[0]-a[0],dy=z[1]-a[1],L=Math.hypot(dx,dy);
      let nx=-dy/L,ny=dx/L; // bend away from body centre
      const cx=(A.N[0]+A.P[0])/2,cy=(A.N[1]+A.P[1])/2; if((mx+nx-cx)**2+(my+ny-cy)**2<(mx-cx)**2+(my-cy)**2){nx=-nx;ny=-ny}
      const off=Math.min(14,L*.35)+6, s=[a[0]+nx*7,a[1]+ny*7], e=[z[0]+nx*7,z[1]+ny*7], c=[mx+nx*off,my+ny*off];
      const head=(p,q)=>{const vx=p[0]-q[0],vy=p[1]-q[1],l=Math.hypot(vx,vy)||1,ux=vx/l,uy=vy/l;return `M${(p[0]-ux*5-uy*3).toFixed(1)} ${(p[1]-uy*5+ux*3).toFixed(1)} L${p[0].toFixed(1)} ${p[1].toFixed(1)} L${(p[0]-ux*5+uy*3).toFixed(1)} ${(p[1]-uy*5-ux*3).toFixed(1)}`};
      arrow=`<g fill="none" stroke="var(--accent)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" opacity=".75"><path d="M${s[0].toFixed(1)} ${s[1].toFixed(1)} Q${c[0].toFixed(1)} ${c[1].toFixed(1)} ${e[0].toFixed(1)} ${e[1].toFixed(1)}" stroke-dasharray="3 3"/><path d="${head(e,c)}"/><path d="${head(s,c)}"/></g>`;
    }
  }
  const front=def.b==="front";
  const svg=`<svg class="fig" viewBox="0 ${top} 200 ${110-top}" role="img" aria-label="${tr("Анимация","Animation")}: ${esc(byId[id].name)}">
   <line x1="0" y1="105" x2="200" y2="105" stroke="var(--line)" stroke-width="1"/>
   ${mat}
   <g fill="none" stroke="var(--prop)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${props}</g>
   ${arrow}
   <circle data-j="hl" r="0" fill="var(--accent)" opacity=".28"/>
   <g fill="none" stroke-linecap="round" stroke-linejoin="round" opacity="${front?1:.5}">
    <polyline data-j="leg2" stroke="var(--legs)" stroke-width="7"/><polyline data-j="arm2" stroke="var(--skin)" stroke-width="5"/>
   </g>
   <g fill="none" stroke-linecap="round" stroke-linejoin="round">
    <polyline data-j="leg1" stroke="var(--legs)" stroke-width="7.5"/>
    <path data-j="torso" fill="var(--top)" stroke="var(--top)" stroke-width="2"/>
    <line data-j="neck" stroke="var(--skin)" stroke-width="4.5"/>
    <polyline data-j="arm1" stroke="var(--skin)" stroke-width="5"/>
    ${(def.props||[]).includes("band")?'<line data-j="band" stroke="var(--accent)" stroke-width="2.5"/>':""}
   </g>
   ${(def.props||[]).includes("weight")?'<rect data-j="weight" width="10" height="9" rx="3" fill="var(--prop)"/>':""}
   <circle data-j="bun" r="4.2" fill="var(--hair)"/>
   <circle data-j="head" r="7" fill="var(--skin)"/>
   <path data-j="hair" fill="var(--hair)"/>
  </svg>`;
  return `<div class="figwrap ${cls||""}" data-fig="${id}">${svg}${cls==="mini"?"":'<p class="figlbl" aria-live="off"></p>'}</div>`;
}
const RM=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const pt=a=>a[0].toFixed(1)+","+a[1].toFixed(1);
function ss(x){x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
function cycle(now,dur){const t=(now%dur)/dur;
  if(t<.08)return 0; if(t<.45)return ss((t-.08)/.37); if(t<.6)return 1; if(t<.95)return 1-ss((t-.6)/.35); return 0}
function quadAt(a,c,b,t){const u=1-t;return [u*u*a[0]+2*u*t*c[0]+t*t*b[0],u*u*a[1]+2*u*t*c[1]+t*t*b[1]]}
function torsoPath(N,C,P,front){
  const W=front?[9,6.5,8.5]:[6.5,4.6,6.2]; const L=[],R=[];
  for(let i=0;i<=6;i++){const t=i/6;const p=quadAt(N,C,P,t);
    const q=quadAt(N,C,P,Math.min(1,t+.01)),o=quadAt(N,C,P,Math.max(0,t-.01));let tx=q[0]-o[0],ty=q[1]-o[1];const l=Math.hypot(tx,ty)||1;tx/=l;ty/=l;
    const w=t<.5?W[0]+(W[1]-W[0])*(t/.5):W[1]+(W[2]-W[1])*((t-.5)/.5);
    L.push([p[0]-ty*w,p[1]+tx*w]);R.push([p[0]+ty*w,p[1]-tx*w]);}
  return "M"+L.map(pt).join(" L")+" L"+R.reverse().map(pt).join(" L")+"Z";
}
function drawFig(wrap,now){
  const id=wrap.dataset.fig, def=FIG[id]; if(!def)return;
  const A=def._a,Z=def._z,dur=def.dur||3200;
  const e=RM?(Math.floor(now/2600)%2):cycle(now,dur);
  const p={}; for(const k in A){p[k]=[A[k][0]+(Z[k][0]-A[k][0])*e,A[k][1]+(Z[k][1]-A[k][1])*e]}
  const svg=wrap.firstElementChild, q=j=>svg.querySelector('[data-j="'+j+'"]');
  q("leg1").setAttribute("points",[p.P,p.K1,p.F1].map(pt).join(" "));
  q("leg2").setAttribute("points",[p.P,p.K2,p.F2].map(pt).join(" "));
  q("arm1").setAttribute("points",[p.N,p.E1,p.W1].map(pt).join(" "));
  q("arm2").setAttribute("points",[p.N,p.E2,p.W2].map(pt).join(" "));
  q("torso").setAttribute("d",torsoPath(p.N,p.C,p.P,def.b==="front"));
  const nk=q("neck"); nk.setAttribute("x1",p.N[0]);nk.setAttribute("y1",p.N[1]);nk.setAttribute("x2",p.H[0]);nk.setAttribute("y2",p.H[1]);
  const hd=q("head"); hd.setAttribute("cx",p.H[0]);hd.setAttribute("cy",p.H[1]);
  // hair: cap on the side of the head away from the neck + bun on top/back
  let ux=p.H[0]-p.N[0],uy=p.H[1]-p.N[1];const ul=Math.hypot(ux,uy)||1;ux/=ul;uy/=ul;
  const back=def.b==="front"?0:1; // side views face left: back of head is +x
  const bx=p.H[0]+ux*5.5+back*4.5, by=p.H[1]+uy*5.5;
  const bn=q("bun"); bn.setAttribute("cx",bx.toFixed(1)); bn.setAttribute("cy",by.toFixed(1));
  const r=7.6, a0=Math.atan2(uy,ux);
  const sa=a0-(def.b==="front"?1.5:0.9), ea=a0+(def.b==="front"?1.5:2.3);
  const P1=[p.H[0]+r*Math.cos(sa),p.H[1]+r*Math.sin(sa)],P2=[p.H[0]+r*Math.cos(ea),p.H[1]+r*Math.sin(ea)];
  q("hair").setAttribute("d",`M${pt(P1)} A${r} ${r} 0 0 1 ${pt(P2)} Q${pt([p.H[0]+ux*1.5,p.H[1]+uy*1.5])} ${pt(P1)}Z`);
  const b=q("band"); if(b){b.setAttribute("x1",p.W1[0]);b.setAttribute("y1",p.W1[1]);b.setAttribute("x2",p.W2[0]);b.setAttribute("y2",p.W2[1])}
  const w=q("weight"); if(w){w.setAttribute("x",p.W1[0]-5);w.setAttribute("y",p.W1[1]-1)}
  const hl=q("hl");
  if(def.hl){
    const lerp=t=>[p.N[0]+(p.P[0]-p.N[0])*t,p.N[1]+(p.P[1]-p.N[1])*t];
    const c={belly:lerp(.66),pelvis:p.P,glute:p.P,chest:lerp(.2),back:lerp(.3),neck:[(p.N[0]+p.H[0])/2,(p.N[1]+p.H[1])/2]}[def.hl];
    hl.setAttribute("cx",c[0].toFixed(1));hl.setAttribute("cy",c[1].toFixed(1));
    hl.setAttribute("r",(7+7*e).toFixed(1));
  }
  const lb=wrap.querySelector(".figlbl");
  if(lb){const L=LBL[id]||[tr("Начало","Start"),tr("Движение","Movement")];const txt=e<0.5?L[0]:L[1];if(lb.textContent!==txt){lb.textContent=txt;lb.classList.toggle("on",e>=0.5)}}
}
function figLoop(now){document.querySelectorAll(".figwrap").forEach(s=>drawFig(s,now));requestAnimationFrame(figLoop)}
requestAnimationFrame(figLoop);

function thumbHTML(id){return `<div class="thumb">${figSVG(id,"mini")}</div>`}
function mediaHTML(id,small){return `<div class="figcard${small?" small-media":""}">${figSVG(id)}</div>`}

/* ---------- what the partner sees (Together tab). Measurements are never included. ---------- */
function summary(){
  const days={}; const from=new Date(); from.setDate(from.getDate()-34); const fromKey=ymd(from);
  const keys=Object.keys(S.done).filter(k=>S.done[k]).sort();
  for(const k of keys){ if(k<fromKey) continue; const x=S.done[k]; days[k]={w:Math.max(1,x.min||1),t:{ru:FOCUS_RU[x.focus]||"",en:FOCUS_EN[x.focus]||""}}; }
  let streak=0;{const d=new Date();if(!S.done[ymd(d)])d.setDate(d.getDate()-1);while(S.done[ymd(d)]){streak++;d.setDate(d.getDate()-1)}}
  const lastK=keys[keys.length-1], lx=lastK&&S.done[lastK];
  const f=S.profile?FOCUS[new Date().getDay()]:null;
  return {
    days, streak, streakUnit:"days", weekWorkouts:countWeek(), weekGoal:6, totalWorkouts:keys.length,
    today:f?{planned:"workout",title:{ru:FOCUS_RU[f],en:FOCUS_EN[f]}}:null,
    lastWorkout:lx?{date:lx.at||(lastK+"T12:00:00"),title:{ru:FOCUS_RU[lx.focus]||"",en:FOCUS_EN[lx.focus]||""},min:lx.min||0}:null,
  };
}
HWP.team.boot({summary});

applyTheme();
render();
})();
