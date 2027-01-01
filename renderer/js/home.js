// Contadores da página inicial
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('n-surv').textContent = DBD.builds.filter(b => b.papel === 'sobrevivente').length;
  document.getElementById('n-killer').textContent = DBD.builds.filter(b => b.papel === 'assassino').length;
});
