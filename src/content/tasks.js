import { M1 } from './tasks1.js';
import { M2 } from './tasks2.js';
import { M3 } from './tasks3.js';
import { M4 } from './tasks4.js';
import { M5 } from './tasks5.js';
import { M6 } from './tasks6.js';
import { M7 } from './tasks7.js';
import { M8 } from './tasks8.js';
import { M9 } from './tasks9.js';
import { M10 } from './tasks10.js';
import { M11 } from './tasks11.js';
export const MODULES = [
  { id: 'm1', t: 'Плата', d: 'Консоль, светодиоды, кнопки, экран', tasks: M1 },
  { id: 'm2', t: 'Датчики', d: 'Линия, расстояние, фильтры, гироскоп', tasks: M2 },
  { id: 'm3', t: 'Движение', d: 'Моторы, энкодеры, повороты, одометрия', tasks: M3 },
  { id: 'm4', t: 'Линия', d: 'Регуляторы, перекрёстки, маршруты', tasks: M4 },
  { id: 'm5', t: 'Предметы', d: 'Дальномер, хват, объезд, поиск', tasks: M5 },
  { id: 'm11', t: 'Найди ошибку', d: 'Почини программу, в которой испорчено одно место', tasks: M11 },
  { id: 'm6', t: 'Олимпиада', d: 'Задачи регионального и заключительного этапов', tasks: M6 },
  { id: 'm10', t: 'Тренировочные туры', d: 'Новые большие задачи с жеребьёвкой', tasks: M10 },
  { id: 'm7', pt: true, t: 'Манипулятор', d: 'Сервы, кинематика, перенос шашек', tasks: M7 },
  { id: 'm8', pt: true, t: 'Шашки', d: 'Камера, метки, цвета, перестановки', tasks: M8 },
  { id: 'm9', pt: true, t: 'Маркер и порт А', d: 'Задачи проектного тура финала 2026', tasks: M9 },
];
export const TASKS = MODULES.flatMap(m => m.tasks.map(t => Object.assign(t, { mod: m.id })));
