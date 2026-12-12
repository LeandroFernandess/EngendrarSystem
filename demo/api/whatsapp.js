const TARGETS = {
  "geral": "https://wa.me/5531999999999?text=Ol%C3%A1%2C%20gostaria%20de%20solicitar%20um%20or%C3%A7amento%21",
  "contato": "https://wa.me/5531999999999?text=Ol%C3%A1%2C%20gostaria%20de%20solicitar%20um%20or%C3%A7amento%21",
  "seja-cliente": "https://wa.me/5531999999999?text=Ol%C3%A1%21%20Quero%20ser%20cliente%20da%20Engendrar%20e%20gostaria%20de%20conversar%20sobre%20uma%20demanda."
};
module.exports = (req, res) => {
  const origin = new URL(req.url, 'http://x').searchParams.get('origem') || 'geral';
  res.setHeader('Cache-Control', 'no-store');
  res.redirect(302, TARGETS[origin] || TARGETS.geral);
};
