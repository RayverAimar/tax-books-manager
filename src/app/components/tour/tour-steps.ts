import { formatShortcut } from '@/shared/components/shell/format';

export type TourSide = 'right' | 'bottom' | 'left' | 'top';

export interface TourStep {
  /** `data-tour` value of the element to spotlight; none shows a centered card. */
  target?: string;
  side?: TourSide;
  /** The user must click the spotlighted element to go on; 'navigate' hands over to the next page's tour. */
  advanceOn?: 'click' | 'navigate';
  title: string;
  body: string;
}

export type TourKind = 'home' | 'book';

/** Each tour stays on one page, so the user never gets moved around. */
export const TOURS: Record<TourKind, { storageKey: string; steps: readonly TourStep[]; next?: TourKind }> = {
  home: {
    storageKey: 'tour_done',
    next: 'book',
    steps: [
      {
        title: 'Bienvenido a Libros Electrónicos',
        body:
          'Lleva tu Registro de Ventas y de Compras y déjalos listos para SUNAT. ' +
          'Te mostramos lo principal en cinco pasos.'
      },
      {
        target: 'company',
        side: 'right',
        title: 'Tus empresas',
        body: `Cambia de empresa o agrega una nueva desde aquí (${formatShortcut('O', { shift: true })}).`
      },
      {
        target: 'books',
        side: 'right',
        title: 'Libros y meses',
        body: 'Cada libro lista sus meses con la cantidad de comprobantes. Un clic abre ese mes.'
      },
      {
        target: 'period',
        side: 'bottom',
        title: 'Cambia de mes',
        body: `Usa las flechas (${formatShortcut('[')} y ${formatShortcut(']')}) o elige el mes en el calendario.`
      },
      {
        target: 'igv',
        side: 'bottom',
        title: 'Tu IGV del mes',
        body: 'El IGV por pagar es el IGV de tus ventas menos el de tus compras.'
      },
      {
        target: 'settings',
        side: 'right',
        title: 'Configuración',
        body:
          'Guarda tu API Key de PeruAPI para buscar RUC y DNI, y corrige los datos de tu empresa ' +
          `(${formatShortcut(',')}).`
      },
      {
        target: 'tutorial',
        side: 'right',
        title: 'Cuando quieras repasar',
        body: 'Abre Tutorial en cualquier pantalla y te mostramos lo que hay en ella.'
      },
      {
        target: 'book-sales',
        side: 'right',
        advanceOn: 'navigate',
        title: 'Abre tu Registro de Ventas',
        body: 'Haz clic en Registro de Ventas y seguimos dentro del libro.'
      }
    ]
  },
  book: {
    storageKey: 'tour_book_done',
    steps: [
      {
        target: 'add',
        side: 'bottom',
        title: 'Agrega un comprobante',
        body: `Registra una boleta o factura (${formatShortcut('N')}). El IGV se calcula solo.`
      },
      {
        target: 'import-export',
        side: 'bottom',
        title: 'Importa y exporta',
        body:
          'Importa el CSV o TXT de SIRE, incluida la propuesta de SUNAT. ' + 'Exporta el ZIP listo para subir a SIRE.'
      },
      {
        target: 'table',
        side: 'right',
        title: 'Tu libro como hoja de cálculo',
        body: 'Doble clic edita una celda y clic derecho abre más opciones. Los errores de SUNAT quedan marcados.'
      },
      {
        target: 'key-columns',
        side: 'bottom',
        title: 'Columnas del contador',
        advanceOn: 'click',
        body: 'Base imponible, % IGV, IGV y Total van resaltadas con su total. Haz clic en el botón para ir a ellas.'
      },
      {
        target: 'panels',
        side: 'left',
        title: 'Gana espacio',
        body:
          `Oculta o muestra el panel de detalle (${formatShortcut('I')}) y la barra lateral ` +
          `(${formatShortcut('\\')}) para ver más columnas en pantallas pequeñas.`
      },
      {
        target: 'declared',
        side: 'bottom',
        title: 'Marca el mes como declarado',
        body: 'Cuando lo presentes a SUNAT, márcalo. Si luego intentas cambiarlo, la app te avisa antes.'
      }
    ]
  }
};
