gsap.registerPlugin(ScrollTrigger);

gsap.utils.toArray('.site-header, .card').forEach(section => {
  gsap.from(section, {
    y: 50,
    opacity: 0,
    duration: 1,
    ease: "power2.out",
    scrollTrigger: {
      trigger: section,
      start: "top 80%",
      end: "bottom 20%",
      toggleActions: "play none none reverse"
    }
  });
});
