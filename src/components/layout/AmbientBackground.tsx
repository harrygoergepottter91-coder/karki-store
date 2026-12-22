"use client";

import { motion } from "framer-motion";

export default function AmbientBackground() {
  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      {/* Lime orb */}
      <motion.div
        className="absolute rounded-full"
        style={{
          width: 500,
          height: 500,
          background: "radial-gradient(circle, rgba(197,232,121,0.25) 0%, transparent 70%)",
          top: "-15%",
          left: "-10%",
          filter: "blur(80px)",
        }}
        animate={{
          x: [0, 60, 0],
          y: [0, 40, 0],
        }}
        transition={{ duration: 16, repeat: Infinity, ease: "easeInOut" }}
      />

      {/* Blue orb */}
      <motion.div
        className="absolute rounded-full"
        style={{
          width: 450,
          height: 450,
          background: "radial-gradient(circle, rgba(100,180,255,0.18) 0%, transparent 70%)",
          bottom: "5%",
          right: "-10%",
          filter: "blur(90px)",
        }}
        animate={{
          x: [0, -70, 0],
          y: [0, -50, 0],
        }}
        transition={{ duration: 20, repeat: Infinity, ease: "easeInOut" }}
      />

      {/* Soft orange orb */}
      <motion.div
        className="absolute rounded-full"
        style={{
          width: 350,
          height: 350,
          background: "radial-gradient(circle, rgba(255,160,80,0.15) 0%, transparent 70%)",
          top: "40%",
          left: "40%",
          filter: "blur(70px)",
        }}
        animate={{
          x: [0, 40, -30, 0],
          y: [0, -30, 20, 0],
        }}
        transition={{ duration: 18, repeat: Infinity, ease: "easeInOut" }}
      />
    </div>
  );
}