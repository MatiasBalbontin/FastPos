/**
 * RUTAS DE LICENCIAMIENTO — FastPOS (Cliente Local)
 * ===================================================
 * Configurado en modo de instalación manual directa.
 * No requiere activación en línea, archivos de firma HMAC ni tokens locales.
 */

import express from 'express';

const router = express.Router();

/**
 * GET /api/license/status
 * Devuelve siempre estado activo para permitir operación offline y servir como health-check.
 */
router.get('/status', (req, res) => {
  res.json({
    licensed: true,
    status: 'active',
    plan: 'pro',
    mode: 'manual_install',
    message: 'FastPOS Desktop activo y autorizado'
  });
});

/**
 * Endpoints no-op para preservar retrocompatibilidad en caso de llamadas externas
 */
router.post('/activate', (req, res) => {
  res.json({ success: true, message: 'FastPOS ya se encuentra activo.', plan: 'pro' });
});

router.post('/login', (req, res) => {
  res.json({ success: true, message: 'Sesión activa.', plan: 'pro' });
});

router.post('/forgot-password', (req, res) => {
  res.json({ success: true, message: 'Solicitud procesada.' });
});

router.post('/reset-password', (req, res) => {
  res.json({ success: true, message: 'Contraseña restablecida.' });
});

export default router;
