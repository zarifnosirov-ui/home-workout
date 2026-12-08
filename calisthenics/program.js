// The training program. Edit this file to change exercises, ranges or progressions.
// Each "track" is a ladder of progressively harder variations. You train one level of
// each track; when you hit the top of the rep range on every set, you move up a level.
// Text is given in two languages: { en, ru }.

window.PROGRAM = {
  // Workouts alternate A, B, A, B... every other day.
  workouts: {
    A: { name: { en: 'Workout A', ru: 'Тренировка A' }, focus: { en: 'Push-ups · Squats · Rows · Plank', ru: 'Отжимания · Приседания · Тяга · Планка' }, tracks: ['push', 'squat', 'row', 'plank'] },
    B: { name: { en: 'Workout B', ru: 'Тренировка B' }, focus: { en: 'Pike push-ups · Glutes · Back · Leg raises', ru: 'Отжимания «пайк» · Ягодицы · Спина · Подъёмы ног' }, tracks: ['pike', 'hinge', 'back', 'legraise'] },
  },

  // unit: 'reps' or 'sec'. side: true = per side (do both sides, log one side's count).
  tracks: {
    push: {
      title: { en: 'Push', ru: 'Жим' }, start: 1, levels: [
        { name: { en: 'Incline push-up', ru: 'Отжимания от опоры' }, cue: { en: 'Hands on a bed or sturdy chair. Body in a straight line, chest to the edge.', ru: 'Руки на кровати или устойчивом стуле. Тело — прямая линия, грудью к краю.' }, sets: 3, min: 8, max: 15, unit: 'reps' },
        { name: { en: 'Push-up', ru: 'Отжимания' }, cue: { en: 'Hands just wider than shoulders, elbows ~45°. Chest touches the floor, full lockout at top. Squeeze glutes.', ru: 'Руки чуть шире плеч, локти ~45°. Грудь касается пола, наверху руки полностью прямые. Ягодицы напряжены.' }, sets: 3, min: 8, max: 15, unit: 'reps' },
        { name: { en: 'Decline push-up', ru: 'Отжимания с ногами на опоре' }, cue: { en: 'Feet on a chair or bed. Keep the hips in line, chest to floor.', ru: 'Ноги на стуле или кровати. Таз на одной линии с телом, грудь к полу.' }, sets: 3, min: 8, max: 15, unit: 'reps' },
        { name: { en: 'Diamond push-up', ru: 'Алмазные отжимания' }, cue: { en: 'Thumbs and index fingers form a diamond under your chest. Elbows stay close.', ru: 'Большие и указательные пальцы образуют ромб под грудью. Локти близко к телу.' }, sets: 3, min: 8, max: 15, unit: 'reps' },
        { name: { en: 'Archer push-up', ru: 'Отжимания «лучник»' }, cue: { en: 'Very wide hands. Lower toward one hand while the other arm stays straight.', ru: 'Руки очень широко. Опускайтесь к одной руке, другая остаётся прямой.' }, sets: 3, min: 5, max: 10, unit: 'reps', side: true },
        { name: { en: 'Pseudo-planche push-up', ru: 'Отжимания «псевдопланш»' }, cue: { en: 'Hands by your hips, fingers turned out, lean forward over your hands.', ru: 'Ладони у таза, пальцы развёрнуты наружу, корпус наклонён вперёд над руками.' }, sets: 3, min: 5, max: 12, unit: 'reps' },
      ],
    },
    squat: {
      title: { en: 'Legs', ru: 'Ноги' }, start: 0, levels: [
        { name: { en: 'Bodyweight squat', ru: 'Приседания' }, cue: { en: 'Feet shoulder-width, sit back and down until thighs are below parallel. Knees track over toes. 2 seconds down.', ru: 'Стопы на ширине плеч, таз назад и вниз, бёдра ниже параллели. Колени смотрят по носкам. Вниз — 2 секунды.' }, sets: 3, min: 12, max: 20, unit: 'reps' },
        { name: { en: 'Split squat', ru: 'Сплит-присед' }, cue: { en: 'Long stance, back knee lowers to just above the floor. Torso upright.', ru: 'Длинный шаг, заднее колено опускается почти до пола. Корпус прямо.' }, sets: 3, min: 8, max: 12, unit: 'reps', side: true },
        { name: { en: 'Bulgarian split squat', ru: 'Болгарский сплит-присед' }, cue: { en: 'Rear foot on a chair or couch. Front shin roughly vertical. Slow down, drive up.', ru: 'Задняя нога на стуле или диване. Передняя голень почти вертикальна. Медленно вниз, мощно вверх.' }, sets: 3, min: 8, max: 12, unit: 'reps', side: true },
        { name: { en: 'Assisted shrimp squat', ru: 'Присед «креветка» с опорой' }, cue: { en: 'Hold a doorframe. Bend one knee back and hold the foot, lower the knee to a pillow.', ru: 'Держитесь за дверной косяк. Согните одну ногу назад и держите стопу, опустите колено на подушку.' }, sets: 3, min: 5, max: 8, unit: 'reps', side: true },
        { name: { en: 'Assisted pistol squat', ru: 'Пистолет с опорой' }, cue: { en: 'Hold a doorframe, one leg straight out in front, sit all the way down on one leg.', ru: 'Держитесь за косяк, одна нога прямая впереди, сядьте полностью на одной ноге.' }, sets: 3, min: 5, max: 8, unit: 'reps', side: true },
        { name: { en: 'Pistol squat', ru: 'Пистолет' }, cue: { en: 'No support. Arms forward for balance. Control the bottom.', ru: 'Без опоры. Руки вперёд для баланса. Контроль в нижней точке.' }, sets: 3, min: 3, max: 8, unit: 'reps', side: true },
      ],
    },
    row: {
      title: { en: 'Pull', ru: 'Тяга' }, start: 0, levels: [
        { name: { en: 'Doorframe row', ru: 'Тяга к дверному косяку' }, cue: { en: 'Grip both sides of a doorframe, feet close to the frame, lean back with straight arms, pull chest to the frame. Squeeze shoulder blades.', ru: 'Возьмитесь за обе стороны косяка, стопы у порога, отклонитесь назад на прямых руках, подтяните грудь к косяку. Сводите лопатки.' }, sets: 3, min: 10, max: 15, unit: 'reps' },
        { name: { en: 'Single-arm doorframe row', ru: 'Тяга к косяку одной рукой' }, cue: { en: 'Same as doorframe row with one hand. Do not rotate the torso.', ru: 'Как тяга к косяку, но одной рукой. Корпус не разворачивается.' }, sets: 3, min: 8, max: 12, unit: 'reps', side: true },
        { name: { en: 'Table row (knees bent)', ru: 'Тяга под столом (колени согнуты)' }, cue: { en: 'Lie under a STURDY table, grip the edge, feet flat, pull chest to the table. Test the table first!', ru: 'Лягте под УСТОЙЧИВЫЙ стол, возьмитесь за край, стопы на полу, тяните грудь к столу. Сначала проверьте стол!' }, sets: 3, min: 8, max: 12, unit: 'reps' },
        { name: { en: 'Table row (legs straight)', ru: 'Тяга под столом (ноги прямые)' }, cue: { en: 'As before, legs straight, body like a plank.', ru: 'Как раньше, но ноги прямые, тело как планка.' }, sets: 3, min: 8, max: 12, unit: 'reps' },
        { name: { en: 'Table row (feet elevated)', ru: 'Тяга под столом (ноги на стуле)' }, cue: { en: 'Heels on a chair. Body straight, pull until chest touches.', ru: 'Пятки на стуле. Тело прямое, тяните, пока грудь не коснётся стола.' }, sets: 3, min: 6, max: 12, unit: 'reps' },
      ],
    },
    plank: {
      title: { en: 'Core', ru: 'Пресс' }, start: 0, levels: [
        { name: { en: 'Plank', ru: 'Планка' }, cue: { en: 'Forearms down, squeeze glutes and quads, ribs down. No sagging hips.', ru: 'Опора на предплечья, ягодицы и бёдра напряжены, рёбра вниз. Таз не провисает.' }, sets: 3, min: 30, max: 60, unit: 'sec' },
        { name: { en: 'Tuck hollow hold', ru: '«Лодочка» с согнутыми ногами' }, cue: { en: 'On your back, lower back pressed into floor, knees tucked, shoulders off the floor.', ru: 'Лёжа на спине, поясница прижата к полу, колени подтянуты, плечи оторваны от пола.' }, sets: 3, min: 20, max: 40, unit: 'sec' },
        { name: { en: 'Hollow body hold', ru: '«Лодочка»' }, cue: { en: 'Arms overhead, legs straight and low, lower back glued to the floor.', ru: 'Руки за головой, ноги прямые и низко, поясница приклеена к полу.' }, sets: 3, min: 20, max: 45, unit: 'sec' },
        { name: { en: 'Hollow rocks', ru: 'Покачивания в «лодочке»' }, cue: { en: 'Hold the hollow position and rock from shoulders to hips.', ru: 'Держите «лодочку» и качайтесь от плеч к тазу.' }, sets: 3, min: 10, max: 20, unit: 'reps' },
      ],
    },
    pike: {
      title: { en: 'Shoulders', ru: 'Плечи' }, start: 0, levels: [
        { name: { en: 'Pike push-up', ru: 'Отжимания «пайк»' }, cue: { en: 'Hips high (upside-down V). Lower the top of your head toward the floor in front of your hands.', ru: 'Таз высоко (перевёрнутая V). Опускайте макушку к полу перед ладонями.' }, sets: 3, min: 6, max: 12, unit: 'reps' },
        { name: { en: 'Elevated pike push-up', ru: '«Пайк» с ногами на стуле' }, cue: { en: 'Feet on a chair, hips stacked over shoulders as much as possible.', ru: 'Ноги на стуле, таз как можно ближе над плечами.' }, sets: 3, min: 6, max: 12, unit: 'reps' },
        { name: { en: 'Wall handstand hold', ru: 'Стойка на руках у стены' }, cue: { en: 'Kick up or walk up the wall, chest facing the wall. Arms locked, body tight.', ru: 'Забегите ногами по стене, грудью к стене. Руки прямые, тело напряжено.' }, sets: 3, min: 20, max: 45, unit: 'sec' },
        { name: { en: 'Wall handstand push-up negative', ru: 'Негативные отжимания в стойке у стены' }, cue: { en: 'From a wall handstand, lower your head to the floor over 3–5 seconds, come down.', ru: 'Из стойки у стены опускайте голову к полу 3–5 секунд, затем слезайте.' }, sets: 3, min: 3, max: 6, unit: 'reps' },
        { name: { en: 'Wall handstand push-up', ru: 'Отжимания в стойке у стены' }, cue: { en: 'Full range: head to floor and press back to lockout.', ru: 'Полная амплитуда: голова к полу и выжать до прямых рук.' }, sets: 3, min: 3, max: 8, unit: 'reps' },
      ],
    },
    hinge: {
      title: { en: 'Glutes & hamstrings', ru: 'Ягодицы и бицепс бедра' }, start: 0, levels: [
        { name: { en: 'Glute bridge', ru: 'Ягодичный мост' }, cue: { en: 'On your back, feet close to your glutes. Drive hips up, squeeze 2 seconds at the top.', ru: 'Лёжа на спине, стопы близко к ягодицам. Поднимите таз, наверху сожмите ягодицы на 2 секунды.' }, sets: 3, min: 12, max: 20, unit: 'reps' },
        { name: { en: 'Single-leg glute bridge', ru: 'Мост на одной ноге' }, cue: { en: 'One foot down, other leg up. Keep hips level.', ru: 'Одна стопа на полу, другая нога вверху. Таз ровный.' }, sets: 3, min: 8, max: 15, unit: 'reps', side: true },
        { name: { en: 'Single-leg hip thrust', ru: 'Ягодичный подъём на одной ноге' }, cue: { en: 'Shoulders on the couch edge, one foot down. Full hip extension.', ru: 'Лопатки на краю дивана, одна стопа на полу. Полное разгибание в тазобедренном.' }, sets: 3, min: 8, max: 15, unit: 'reps', side: true },
        { name: { en: 'Nordic curl negative', ru: 'Нордические сгибания (негатив)' }, cue: { en: 'Kneel on a pillow, heels anchored under a couch. Lower your body forward as slowly as possible, catch with hands.', ru: 'Колени на подушке, пятки зафиксированы под диваном. Опускайте корпус вперёд как можно медленнее, ловите себя руками.' }, sets: 3, min: 3, max: 6, unit: 'reps' },
      ],
    },
    back: {
      title: { en: 'Back', ru: 'Спина' }, start: 0, levels: [
        { name: { en: 'Superman hold', ru: '«Супермен», удержание' }, cue: { en: 'Face down, lift arms, chest and legs. Squeeze glutes and upper back.', ru: 'Лёжа на животе, поднимите руки, грудь и ноги. Напрягите ягодицы и верх спины.' }, sets: 3, min: 20, max: 40, unit: 'sec' },
        { name: { en: 'Prone Y-T-W raises', ru: 'Y-T-W лёжа на животе' }, cue: { en: 'Face down, lift arms into Y, then T, then W shape = 1 rep. Thumbs up, hold each 1 second.', ru: 'Лёжа на животе, руки буквой Y, затем T, затем W = 1 повтор. Большие пальцы вверх, каждую позицию держать 1 секунду.' }, sets: 3, min: 6, max: 12, unit: 'reps' },
        { name: { en: 'Reverse snow angels', ru: 'Обратный «снежный ангел»' }, cue: { en: 'Face down, arms hover off the floor, sweep from hips to overhead and back. Slow.', ru: 'Лёжа на животе, руки над полом, ведите их от бёдер до головы и обратно. Медленно.' }, sets: 3, min: 8, max: 15, unit: 'reps' },
        { name: { en: 'Superman pulls', ru: '«Супермен» с тягой' }, cue: { en: 'In superman position, pull elbows down to ribs like a pull-up, then reach back overhead.', ru: 'В позе «супермен» тяните локти к рёбрам, как в подтягивании, затем снова вытяните руки.' }, sets: 3, min: 10, max: 20, unit: 'reps' },
      ],
    },
    legraise: {
      title: { en: 'Lower abs', ru: 'Низ пресса' }, start: 0, levels: [
        { name: { en: 'Lying knee raise', ru: 'Подъём коленей лёжа' }, cue: { en: 'On your back, hands under hips. Bring knees to chest, lower slowly without arching your back.', ru: 'Лёжа на спине, ладони под тазом. Колени к груди, опускайте медленно, не прогибая поясницу.' }, sets: 3, min: 10, max: 20, unit: 'reps' },
        { name: { en: 'Lying leg raise', ru: 'Подъём прямых ног лёжа' }, cue: { en: 'Legs straight, lower until just above the floor with your lower back pressed down.', ru: 'Ноги прямые, опускайте почти до пола, поясница прижата.' }, sets: 3, min: 8, max: 15, unit: 'reps' },
        { name: { en: 'Reverse crunch', ru: 'Обратные скручивания' }, cue: { en: 'Raise legs, then curl your hips off the floor toward your face. Control on the way down.', ru: 'Поднимите ноги, затем оторвите таз от пола, подкручивая его к лицу. Опускайтесь под контролем.' }, sets: 3, min: 8, max: 15, unit: 'reps' },
        { name: { en: 'Dragon flag negative', ru: '«Флаг дракона» (негатив)' }, cue: { en: 'Hold a heavy couch behind your head. From shoulder stand, lower a rigid body slowly.', ru: 'Держитесь за тяжёлый диван за головой. Из стойки на лопатках медленно опускайте прямое тело.' }, sets: 3, min: 3, max: 6, unit: 'reps' },
      ],
    },
  },

  warmup: [
    { name: { en: 'Jumping jacks (or marching on the spot)', ru: 'Прыжки «звёздочка» (или шаг на месте)' }, sec: 45 },
    { name: { en: 'Arm circles, forward then back', ru: 'Круги руками вперёд и назад' }, sec: 30 },
    { name: { en: 'Hip circles', ru: 'Круги тазом' }, sec: 30 },
    { name: { en: 'Cat-cow', ru: 'Кошка-корова' }, sec: 30 },
    { name: { en: 'Inchworms', ru: '«Гусеница»' }, sec: 45 },
    { name: { en: 'Bodyweight squats, slow', ru: 'Медленные приседания' }, sec: 30 },
    { name: { en: 'Scapular push-ups (shoulder blades only)', ru: 'Отжимания лопатками (двигаются только лопатки)' }, sec: 30 },
    { name: { en: 'Glute bridges', ru: 'Ягодичные мосты' }, sec: 30 },
  ],

  cooldown: [
    { name: { en: 'Doorway chest stretch', ru: 'Растяжка груди в дверном проёме' }, sec: 30 },
    { name: { en: 'Hip flexor stretch — left', ru: 'Растяжка передней поверхности бедра — левая' }, sec: 30 },
    { name: { en: 'Hip flexor stretch — right', ru: 'Растяжка передней поверхности бедра — правая' }, sec: 30 },
    { name: { en: 'Seated hamstring stretch', ru: 'Растяжка задней поверхности бедра сидя' }, sec: 30 },
    { name: { en: "Child's pose, breathe into your belly", ru: 'Поза ребёнка, дышите животом' }, sec: 45 },
  ],

  // Kegel: done every day (on workout days, at the end of the workout).
  // A session = 3 rounds of [slow holds, quick flicks], then reverse kegels to fully relax.
  kegel: {
    sessionsToLevelUp: 14,
    levels: [
      { name: { en: 'Level 1 — Foundation', ru: 'Уровень 1 — Основа' }, hold: 3, relax: 3, holds: 10, flicks: 10, rounds: 3 },
      { name: { en: 'Level 2 — Building', ru: 'Уровень 2 — Развитие' }, hold: 5, relax: 5, holds: 10, flicks: 10, rounds: 3 },
      { name: { en: 'Level 3 — Endurance', ru: 'Уровень 3 — Выносливость' }, hold: 8, relax: 8, holds: 10, flicks: 15, rounds: 3 },
      { name: { en: 'Level 4 — Mastery', ru: 'Уровень 4 — Мастерство' }, hold: 10, relax: 10, holds: 10, flicks: 20, rounds: 3 },
    ],
    roundRest: 30,
    reverseBreaths: 5, // 4s inhale + let pelvic floor drop, 4s exhale
  },
};
