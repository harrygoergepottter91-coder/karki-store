"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";

const productImages = [
  "/onboarding/product-1.webp",
  "/onboarding/product-2.webp",
  "/onboarding/product-3.webp",
  "/onboarding/product-4.webp",
  "/onboarding/product-5.webp",
  "/onboarding/product-6.webp",
  "/onboarding/product-7.webp",
  "/onboarding/product-8.webp",
  "/onboarding/product-9.webp",
];

// Duplicate for seamless loop
const column1 = [...productImages, ...productImages];
const column2 = [...productImages.slice().reverse(), ...productImages.slice().reverse()];
const column3 = [...productImages, ...productImages];

export default function WelcomePage() {
  const router = useRouter();
  const [currentSlide, setCurrentSlide] = useState(0);

  const slides = [
    {
      title: (
        <>
          Everything you need, in{" "}
          <span className="text-yellow-400">one place</span>.
        </>
      ),
      description:
        "From everyday gadgets to cool accessories, discover products that make life easier without breaking the bank.",
      buttonText: "Next →",
    },
    {
      title: (
        <>
          Good finds.{" "}
          <span className="text-yellow-400">Better prices</span>.
        </>
      ),
      description:
        "Your budget matters. Explore affordable picks, discover exciting deals and get more value for every naira.",
      buttonText: "Next →",
    },
    {
      title: (
        <>
          Shop easy. Get it{" "}
          <span className="text-yellow-400">your way</span>.
        </>
      ),
      description:
        "Order in a few taps and choose convenient pickup or delivery. Your next favourite find is just around the corner.",
      buttonText: "Start Shopping →",
    },
  ];

  const handleNext = () => {
    if (currentSlide < slides.length - 1) {
      setCurrentSlide((prev) => prev + 1);
    } else {
      router.push("/shop"); // change to your real shop route
    }
  };

  return (
    <div className="relative min-h-screen bg-black overflow-hidden">
      
      {/* ========== INFINITE SCROLLING BACKGROUND ========== */}
      <div className="absolute inset-0 flex gap-3 px-3 pt-6">
        
        {/* Column 1 */}
        <div className="flex-1 overflow-hidden">
          <motion.div
            className="flex flex-col gap-3"
            animate={{ y: ["0%", "-50%"] }}
            transition={{
              duration: 40,
              ease: "linear",
              repeat: Infinity,
            }}
          >
            {column1.map((src, i) => (
              <div
                key={`col1-${i}`}
                className="rounded-2xl overflow-hidden bg-neutral-900 border border-white/5"
              >
                <img
                  src={src}
                  alt="product"
                  className="w-full h-48 object-cover"
                />
              </div>
            ))}
          </motion.div>
        </div>

        {/* Column 2 */}
        <div className="flex-1 overflow-hidden">
          <motion.div
            className="flex flex-col gap-3"
            animate={{ y: ["-50%", "0%"] }}
            transition={{
              duration: 48,
              ease: "linear",
              repeat: Infinity,
            }}
          >
            {column2.map((src, i) => (
              <div
                key={`col2-${i}`}
                className="rounded-2xl overflow-hidden bg-neutral-900 border border-white/5"
              >
                <img
                  src={src}
                  alt="product"
                  className="w-full h-56 object-cover"
                />
              </div>
            ))}
          </motion.div>
        </div>

        {/* Column 3 */}
        <div className="flex-1 overflow-hidden">
          <motion.div
            className="flex flex-col gap-3"
            animate={{ y: ["0%", "-50%"] }}
            transition={{
              duration: 55,
              ease: "linear",
              repeat: Infinity,
            }}
          >
            {column3.map((src, i) => (
              <div
                key={`col3-${i}`}
                className="rounded-2xl overflow-hidden bg-neutral-900 border border-white/5"
              >
                <img
                  src={src}
                  alt="product"
                  className="w-full h-44 object-cover"
                />
              </div>
            ))}
          </motion.div>
        </div>
      </div>

      {/* Soft fade from top */}
      <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-black via-black/70 to-transparent pointer-events-none" />

      {/* Stronger fade from bottom */}
      <div className="absolute inset-x-0 bottom-0 h-80 bg-gradient-to-t from-black via-black/80 to-transparent pointer-events-none" />

      {/* ========== BOTTOM CARD ========== */}
      <div className="absolute bottom-0 left-0 right-0 px-4 pb-24">
        <motion.div
          key={currentSlide}
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="
            bg-neutral-900/90 
            backdrop-blur-md
            border border-yellow-400/30
            rounded-[28px] 
            px-6 pt-7 pb-6 
            shadow-2xl
            hover:border-yellow-400/60
            hover:shadow-[0_0_25px_rgba(250,204,21,0.15)]
            transition-all duration-300
          "
        >
          {/* Progress Dots */}
          <div className="flex justify-center gap-1.5 mb-5">
            {slides.map((_, index) => (
              <div
                key={index}
                className={`h-1 rounded-full transition-all duration-300 ${
                  index === currentSlide
                    ? "w-7 bg-yellow-400"
                    : "w-1.5 bg-neutral-600"
                }`}
              />
            ))}
          </div>

          {/* Title */}
          <h1 className="text-[22px] md:text-2xl font-bold text-center text-white leading-snug mb-3">
            {slides[currentSlide].title}
          </h1>

          {/* Description */}
          <p className="text-center text-neutral-300 text-[14px] leading-relaxed mb-7 px-1">
            {slides[currentSlide].description}
          </p>

          {/* Button */}
          <button
            onClick={handleNext}
            className="
              w-full 
              bg-yellow-400 hover:bg-yellow-300 
              active:scale-[0.98] 
              transition-all 
              text-black font-semibold text-[16px] 
              py-3.5 rounded-full
            "
          >
            {slides[currentSlide].buttonText}
          </button>
        </motion.div>
      </div>
    </div>
  );
}