import express from 'express';
import { spawn } from 'child_process';
import os from 'os';

const router = express.Router();

/**
 * Obtiene la lista de nombres de impresoras instaladas en el sistema (Windows)
 */
function getSystemPrinters(): Promise<{ printers: string[]; defaultPrinter?: string }> {
  return new Promise((resolve) => {
    if (os.platform() !== 'win32') {
      return resolve({ printers: [] });
    }

    const ps = spawn('powershell', [
      '-NoProfile',
      '-Command',
      'Get-CimInstance Win32_Printer | Select-Object Name, Default | ConvertTo-Json'
    ]);

    let stdout = '';
    let stderr = '';

    ps.stdout.on('data', (data) => {
      stdout += data.toString();
    });

    ps.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    ps.on('close', (code) => {
      if (code !== 0 || !stdout.trim()) {
        return resolve({ printers: [] });
      }

      try {
        const parsed = JSON.parse(stdout);
        const list = Array.isArray(parsed) ? parsed : [parsed];
        const printers = list.map((p: any) => p.Name).filter(Boolean);
        const def = list.find((p: any) => p.Default === true)?.Name;
        resolve({ printers, defaultPrinter: def });
      } catch {
        // Fallback: si JSON falla, parsear líneas
        const lines = stdout.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
        resolve({ printers: lines });
      }
    });

    ps.on('error', () => {
      resolve({ printers: [] });
    });
  });
}

/**
 * Envía texto a la impresora de Windows seleccionada mediante Out-Printer
 */
function sendTextToPrinter(printerName: string, text: string): Promise<boolean> {
  return new Promise((resolve) => {
    if (os.platform() !== 'win32') {
      console.warn('[PRINTER] Impresión nativa solo disponible en Windows');
      return resolve(false);
    }

    // PowerShell command para enviar stdin a Out-Printer
    const args = ['-NoProfile', '-Command'];
    if (printerName && printerName.trim()) {
      // Escapar comillas dobles en el nombre de la impresora
      const safePrinter = printerName.replace(/"/g, '`"');
      args.push(`$Input | Out-Printer -Name "${safePrinter}"`);
    } else {
      args.push('$Input | Out-Printer');
    }

    const ps = spawn('powershell', args);

    ps.stdin.write(text, 'utf-8');
    ps.stdin.end();

    let stderr = '';
    ps.stderr.on('data', (d) => {
      stderr += d.toString();
    });

    ps.on('close', (code) => {
      if (code !== 0) {
        console.error('[PRINTER] Error al imprimir:', stderr);
        return resolve(false);
      }
      resolve(true);
    });

    ps.on('error', (err) => {
      console.error('[PRINTER] Error spawn powershell:', err);
      resolve(false);
    });
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// ENDPOINTS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * GET /api/printers
 * Lista todas las impresoras del sistema
 */
router.get('/', async (req, res, next) => {
  try {
    const data = await getSystemPrinters();
    res.json(data);
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/printers/print
 * Imprime un texto / ticket en la impresora indicada
 */
router.post('/print', async (req, res, next) => {
  try {
    const { printer_name, ticket_text, copies } = req.body;

    if (!ticket_text || typeof ticket_text !== 'string') {
      return res.status(400).json({ error: 'Contenido de ticket inválido' });
    }

    const numCopies = Math.max(1, Math.min(5, parseInt(String(copies || 1), 10)));
    let successAll = true;

    for (let i = 0; i < numCopies; i++) {
      const ok = await sendTextToPrinter(printer_name || '', ticket_text);
      if (!ok) successAll = false;
    }

    if (successAll) {
      res.json({ success: true, message: 'Ticket enviado a la impresora' });
    } else {
      res.status(500).json({ error: 'No se pudo enviar el documento a la impresora especificada' });
    }
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/printers/test
 * Imprime un ticket de prueba
 */
router.post('/test', async (req, res, next) => {
  try {
    const { printer_name, paper_width, company_name } = req.body;
    const is58 = paper_width === '58mm';
    const width = is58 ? 32 : 42;
    const divider = '='.repeat(width);
    const subDivider = '-'.repeat(width);

    const now = new Date();
    const fechaHora = now.toLocaleString('es-CL');

    const ticketLines = [
      divider,
      centerText('FASTPOS - TICKET DE PRUEBA', width),
      company_name ? centerText(company_name, width) : '',
      divider,
      `Fecha: ${fechaHora}`,
      `Impresora: ${printer_name || 'Predeterminada'}`,
      `Ancho: ${is58 ? '58 mm' : '80 mm'}`,
      subDivider,
      centerText('CONEXIÓN EXITOSA ✓', width),
      '',
      is58
        ? 'Impresora configurada\ncorrectamente para tickets.'
        : 'Su impresora térmica se encuentra lista y\ncorrectamente configurada para ventas.',
      subDivider,
      centerText('FastPOS Chile · www.fastpos.cl', width),
      divider,
      '\n\n\n' // Espacio para salida de papel / corte
    ].filter(l => l !== undefined);

    const ticketText = ticketLines.join('\r\n');
    const ok = await sendTextToPrinter(printer_name || '', ticketText);

    if (ok) {
      res.json({ success: true, message: 'Ticket de prueba impreso correctamente' });
    } else {
      res.status(500).json({ error: 'Error al enviar el ticket de prueba a la impresora. Verifique que esté encendida y conectada.' });
    }
  } catch (error) {
    next(error);
  }
});

function centerText(text: string, width: number): string {
  if (text.length >= width) return text;
  const padding = Math.max(0, Math.floor((width - text.length) / 2));
  return ' '.repeat(padding) + text;
}

export default router;
