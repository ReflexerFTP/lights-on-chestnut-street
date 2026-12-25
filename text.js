const T = {
  en: {
    intro: 'The power is out. Pull one cable through the dark, wake the shops up one by one, and watch the street come back to life.',
    play: 'Take the cable', keys: 'Move: WASD, arrows or hold the mouse. Plug in: Space. Undo: Z. Restart block: R.',
    touch: 'Move: the circle on the left, or tap the street. Plug in: the button on the right.', goTouch: 'Walk to the generator: use the circle, or tap the street', stuckTouch: 'The cable is at its limit. Walk back, or unplug the last shop with the arrow at the top.', wide: 'Show the whole block',
    names: { bakery: 'Bakery', flowers: 'Flowers', workshop: 'Workshop', toys: 'Toys', books: 'Books', cinema: 'Cinema', gen: 'Generator' },
    left: 'm of cable', plug: 'Plug in', undo: 'Unplug the last shop (Z)', again: 'Restart this block (R)', sound: 'Sound', credit: '3D models made with Tripo AI. Code written with Claude.', lamps: (a, b) => `Street lamps lit: ${a} of ${b}`,
    go: 'Walk to the generator and take the cable',
    h0: 'Pull the cable to the bakery. It bends around corners, and every metre counts.',
    h1: 'Two shops, one cable. The nearest one is not always the right start.',
    h2: 'Last block. The cinema can show you a way through the hedge.',
    near: 'Close enough. Plug it in!', stuck: 'The cable is at its limit. Walk back, or undo with Z.',
    short: m => `The cable is ${m} m too short to plug in here`,
    cable: m => `The shop gives you ${m} more metres of cable`, open: 'The projector lights a passage through the hedge',
    bakery: 'The bakery is open!', block: 'The gate is open. Go on to the next block.', lampAll: 'Every lamp on this block is lit!',
    end: 'Chestnut Street is awake', rows: ['Street lamps', 'Cable left', 'Time'], m: 'm', replay: 'Play again',
  },
  ru: {
    intro: 'На улице нет света. Протяни один кабель через темноту, разбуди магазины по одному и смотри, как улица оживает.',
    play: 'Взять кабель', keys: 'Ходить: WASD, стрелки или зажатая мышь. Подключить: пробел. Отменить: Z. Квартал заново: R.',
    touch: 'Ходить: круг слева или касание улицы. Подключить: кнопка справа.', goTouch: 'Подойди к генератору: веди круг слева или коснись улицы', stuckTouch: 'Кабель закончился. Вернись назад или отключи магазин стрелкой наверху.', wide: 'Показать весь квартал',
    names: { bakery: 'Пекарня', flowers: 'Цветы', workshop: 'Мастерская', toys: 'Игрушки', books: 'Книги', cinema: 'Кинотеатр', gen: 'Генератор' },
    left: 'м кабеля', plug: 'Подключить', undo: 'Отключить последний магазин (Z)', again: 'Квартал заново (R)', sound: 'Звук', credit: '3D-модели сделаны в Tripo AI. Код написан с Claude.', lamps: (a, b) => `Фонари горят: ${a} из ${b}`,
    go: 'Подойди к генератору и возьми кабель',
    h0: 'Дотяни кабель до пекарни. Он огибает углы, и каждый метр на счету.',
    h1: 'Два магазина, один кабель. Начинать с ближайшего не всегда правильно.',
    h2: 'Последний квартал. Кинотеатр может показать проход в изгороди.',
    near: 'Достаточно близко. Подключай!', stuck: 'Кабель закончился. Вернись назад или отмени шаг клавишей Z.',
    short: m => `Не хватает ${m} м, чтобы подключить здесь`,
    cable: m => `Магазин даёт тебе ещё ${m} м кабеля`, open: 'Проектор осветил проход в изгороди',
    bakery: 'Пекарня открыта!', block: 'Ворота открыты. Иди в следующий квартал.', lampAll: 'Все фонари квартала горят!',
    end: 'Каштановая улица проснулась', rows: ['Фонари', 'Осталось кабеля', 'Время'], m: 'м', replay: 'Сыграть ещё раз',
  },
};
const want = new URLSearchParams(location.search).get('lang') || navigator.language || 'en';
export const lang = want.toLowerCase().startsWith('ru') ? 'ru' : 'en';
export default T[lang];
