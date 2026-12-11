module.exports = (req, res) => {
  res.setHeader('Set-Cookie', 'csrftoken=demo; Path=/; SameSite=Lax; Secure');
  res.setHeader('Cache-Control', 'no-store');
  res.status(204).end();
};
