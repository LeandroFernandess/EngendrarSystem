module.exports = (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Método não permitido.' });
    return;
  }
  res.status(201).json({ ok: true, message: "Vers\u00e3o de demonstra\u00e7\u00e3o: nenhum dado foi enviado ou guardado. No site real, a solicita\u00e7\u00e3o chega \u00e0 equipe da Engendrar." });
};
