import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import mountainLake from "@/assets/auth/mountain-lake.webp";
import redFox from "@/assets/auth/red-fox.webp";
import oregonCoast from "@/assets/auth/oregon-coast.webp";

const slides = [
  {
    image: mountainLake,
    title: "Sunrise in the Dolomites",
    alt: "Sunlit peaks reflect in an alpine lake beside a wooden boathouse.",
    photographer: "Intricate Explorer",
    source: "https://unsplash.com/photos/gjI-YoxuFys",
  },
  {
    image: redFox,
    title: "Red fox in the forest",
    alt: "A red fox looks to the left against a soft green woodland backdrop.",
    photographer: "Richard Dowling",
    source: "https://unsplash.com/photos/--T4ASspayU",
  },
  {
    image: oregonCoast,
    title: "Oregon coast",
    alt: "Pacific waves roll onto a sandy beach beneath forested cliffs.",
    photographer: "Elena Ivanova",
    source: "https://unsplash.com/photos/aQJOmPuKe4A",
  },
] as const;

export function LoginCarousel() {
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(() => !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [hovered, setHovered] = useState(false);
  const slide = slides[active];

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    function stopForReducedMotion(event: MediaQueryListEvent) {
      if (event.matches) setPlaying(false);
    }
    preference.addEventListener("change", stopForReducedMotion);
    return () => preference.removeEventListener("change", stopForReducedMotion);
  }, []);

  useEffect(() => {
    if (!playing || hovered) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setActive((current) => (current + 1) % slides.length);
    }, 7000);
    return () => window.clearInterval(timer);
  }, [playing, hovered]);

  function moveBy(offset: number) {
    setPlaying(false);
    setActive((current) => (current + offset + slides.length) % slides.length);
  }

  return (
    <section
      aria-label="Nature photography"
      aria-roledescription="carousel"
      className="login-carousel"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setPlaying(false)}
    >
      {slides.map(({ image, alt, title }, index) => (
        <img key={title} src={image} alt={alt} aria-hidden={index !== active} data-active={index === active} width={900} height={1000} loading={index === 0 ? "eager" : "lazy"} decoding="async" />
      ))}
      <div className="login-carousel-footer">
        <div className="min-w-0">
          <p aria-live={playing ? "off" : "polite"} className="text-[clamp(1rem,2.25vw,1.75rem)] leading-tight font-semibold tracking-tight">{slide.title}</p>
          <a href={slide.source} target="_blank" rel="noreferrer" className="mt-0.5 inline-block text-xs text-white/90 underline-offset-3 hover:underline">
            Photo by {slide.photographer}
          </a>
        </div>
        <div className="login-carousel-controls">
          <button type="button" aria-label="Previous photo" onClick={() => moveBy(-1)}>
            <ChevronLeft size={18} aria-hidden />
          </button>
          <button type="button" aria-label="Next photo" onClick={() => moveBy(1)}>
            <ChevronRight size={18} aria-hidden />
          </button>
        </div>
      </div>
    </section>
  );
}
