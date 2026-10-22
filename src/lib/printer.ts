/**
 * Servicio de impresión de tickets para impresoras térmicas
 */

export interface PrinterConfig {
  printer_enabled?: string;       // 'true' | 'false'
  printer_name?: string;          // Nombre de la impresora de Windows
  printer_paper_width?: string;   // '80mm' | '58mm'
  printer_auto_cut?: string;      // 'true' | 'false'
  printer_open_drawer?: string;   // 'true' | 'false'
  printer_copies?: string;        // '1' | '2'
  printer_footer_msg?: string;    // Texto de despedida
  company_name?: string;
  company_rut?: string;
  company_address?: string;
  company_phone?: string;
}

export interface TicketItem {
  name: string;
  quantity: number;
  price: number;
}

export interface SaleTicketData {
  ticket_id?: string;
  items: TicketItem[];
  total: number;
  payment_method: string;
  customer_name?: string;
  customer_rut?: string;
  cashier?: string;
  date?: Date;
}

/**
 * Centra un texto dentro de un ancho determinado
 */
function center(text: string, width: number): string {
  if (text.length >= width) return text.substring(0, width);
  const pad = Math.floor((width - text.length) / 2);
  return ' '.repeat(pad) + text;
}

/**
 * Formatea una línea con texto a la izquierda y texto a la derecha
 */
function leftRight(left: string, right: string, width: number): string {
  const maxLeft = width - right.length - 1;
  const l = left.length > maxLeft ? left.substring(0, maxLeft) : left;
  const spaces = Math.max(1, width - l.length - right.length);
  return l + ' '.repeat(spaces) + right;
}

/**
 * Formatea el ticket en texto plano para rollos térmicos
 */
export function formatTicketText(sale: SaleTicketData, config: PrinterConfig): string {
  const is58 = config.printer_paper_width === '58mm';
  const width = is58 ? 32 : 42;
  const divider = '='.repeat(width);
  const subDivider = '-'.repeat(width);

  const lines: string[] = [];

  // Encabezado Empresa
  lines.push(divider);
  lines.push(center(config.company_name || 'FASTPOS', width));
  if (config.company_rut) lines.push(center(`RUT: ${config.company_rut}`, width));
  if (config.company_address) lines.push(center(config.company_address, width));
  if (config.company_phone) lines.push(center(`Tel: ${config.company_phone}`, width));
  lines.push(divider);

  // Datos Venta
  const fecha = (sale.date || new Date()).toLocaleString('es-CL');
  lines.push(leftRight(`Fecha: ${fecha}`, '', width));
  if (sale.ticket_id) {
    lines.push(leftRight(`Ticket: #${sale.ticket_id}`, '', width));
  }
  if (sale.cashier) {
    lines.push(leftRight(`Cajero: ${sale.cashier}`, '', width));
  }
  if (sale.customer_name) {
    lines.push(leftRight(`Cliente: ${sale.customer_name}`, '', width));
  }
  lines.push(subDivider);

  // Detalle de Items
  lines.push(leftRight('CANT  PRODUCTO', 'SUBTOTAL', width));
  lines.push(subDivider);

  for (const item of sale.items) {
    const qtyStr = `${item.quantity}x `;
    const subtotalStr = `$${(item.quantity * item.price).toLocaleString('es-CL')}`;
    
    // Si el nombre es largo, poner el nombre arriba y el subtotal alineado
    const itemLine = `${qtyStr}${item.name}`;
    if (itemLine.length + subtotalStr.length + 1 > width) {
      lines.push(itemLine);
      lines.push(leftRight(`   @ $${item.price.toLocaleString('es-CL')}`, subtotalStr, width));
    } else {
      lines.push(leftRight(itemLine, subtotalStr, width));
    }
  }

  lines.push(subDivider);

  // Totales
  const totalStr = `$${Math.round(sale.total).toLocaleString('es-CL')}`;
  lines.push(leftRight('TOTAL A PAGAR:', totalStr, width));

  // Método de pago
  const metodoMap: Record<string, string> = {
    cash: 'Efectivo',
    card: 'Tarjeta (Débito/Crédito)',
    credit: 'Venta Fiada (Crédito)',
    transfer: 'Transferencia'
  };
  const metodoLabel = metodoMap[sale.payment_method] || sale.payment_method;
  lines.push(leftRight('Forma de pago:', metodoLabel, width));

  // Pie de ticket
  lines.push(subDivider);
  if (config.printer_footer_msg) {
    lines.push(center(config.printer_footer_msg, width));
  } else {
    lines.push(center('¡Gracias por su compra!', width));
  }
  lines.push(divider);
  lines.push('\n\n\n'); // Margen para corte de papel

  return lines.join('\r\n');
}

/**
 * Envía el ticket a imprimir automáticamente si la impresora está habilitada
 */
export async function printTicketIfEnabled(sale: SaleTicketData, config: PrinterConfig): Promise<boolean> {
  if (config.printer_enabled !== 'true') {
    // Si no está habilitada, no hace nada
    return false;
  }

  try {
    const ticketText = formatTicketText(sale, config);
    const res = await fetch('/api/printers/print', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        printer_name: config.printer_name,
        ticket_text: ticketText,
        copies: config.printer_copies || '1'
      })
    });

    return res.ok;
  } catch (error) {
    console.error('[PRINTER] Error al imprimir ticket:', error);
    return false;
  }
}
