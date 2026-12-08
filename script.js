const toggle=document.querySelector('.menu-toggle');
const nav=document.querySelector('.nav');
toggle.addEventListener('click',()=>{const open=nav.classList.toggle('open');toggle.setAttribute('aria-expanded',String(open));});
nav.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{nav.classList.remove('open');toggle.setAttribute('aria-expanded','false');}));
document.getElementById('year').textContent=new Date().getFullYear();
const lightbox=document.querySelector('.lightbox');
const lightboxImage=lightbox.querySelector('img');
const galleryButtons=[...document.querySelectorAll('.gallery-card')];
let current=-1;
function showImage(index){current=(index+galleryButtons.length)%galleryButtons.length;const button=galleryButtons[current];lightboxImage.src=button.dataset.full;lightboxImage.alt=button.querySelector('img').alt;}
function openLightbox(index){showImage(index);lightbox.classList.add('open');lightbox.setAttribute('aria-hidden','false');document.body.style.overflow='hidden';}
function closeLightbox(){lightbox.classList.remove('open');lightbox.setAttribute('aria-hidden','true');document.body.style.overflow='';}
galleryButtons.forEach((button,index)=>button.addEventListener('click',()=>openLightbox(index)));
document.querySelector('.map-open').addEventListener('click',()=>{lightboxImage.src='assets/images/mapa-osiedla.webp';lightboxImage.alt='Mapa Osiedla Piastowskiego';current=-1;lightbox.classList.add('open');lightbox.setAttribute('aria-hidden','false');document.body.style.overflow='hidden';});
lightbox.querySelector('.lightbox-close').addEventListener('click',closeLightbox);
lightbox.querySelector('.lightbox-prev').addEventListener('click',()=>{if(current>=0)showImage(current-1)});
lightbox.querySelector('.lightbox-next').addEventListener('click',()=>{if(current>=0)showImage(current+1)});
lightbox.addEventListener('click',e=>{if(e.target===lightbox)closeLightbox()});
document.addEventListener('keydown',e=>{if(!lightbox.classList.contains('open'))return;if(e.key==='Escape')closeLightbox();if(e.key==='ArrowLeft'&&current>=0)showImage(current-1);if(e.key==='ArrowRight'&&current>=0)showImage(current+1)});
