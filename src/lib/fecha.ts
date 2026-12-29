import { evento } from '../config';

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

const m = evento.fechaISO.match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/);
if (!m) throw new Error('evento.fechaISO debe tener el formato AAAA-MM-DDTHH:MM');

const [, y, mo, d, hh = '00', mm = '00'] = m;
export const anio = Number(y);
export const mes = Number(mo) - 1; // 0-11
export const dia = Number(d);
const hora24 = Number(hh);

// Fecha "de calendario" sin zona horaria (para el día de la semana y la cuadrícula)
const utc = new Date(Date.UTC(anio, mes, dia));
export const diaSemana = DIAS[utc.getUTCDay()];
export const nombreMes = MESES[mes];

export const horaTexto = `${((hora24 + 11) % 12) + 1}:${mm} ${hora24 < 12 ? 'a. m.' : 'p. m.'}`;
export const fechaLarga = `${diaSemana[0].toUpperCase() + diaSemana.slice(1)} ${dia} de ${nombreMes} de ${anio}`;

/** Celdas del calendario del mes (semana empieza en lunes). null = celda vacía. */
export function celdasCalendario(): (number | null)[] {
  const primero = new Date(Date.UTC(anio, mes, 1)).getUTCDay(); // 0 = domingo
  const offset = (primero + 6) % 7;
  const diasMes = new Date(Date.UTC(anio, mes + 1, 0)).getUTCDate();
  const celdas: (number | null)[] = Array(offset).fill(null);
  for (let i = 1; i <= diasMes; i++) celdas.push(i);
  while (celdas.length % 7) celdas.push(null);
  return celdas;
}
