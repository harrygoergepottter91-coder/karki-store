"use client";

import { Suspense, useState, useEffect } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronLeft,
  ChevronDown,
  Camera,
  User,
  Mail,
  Phone,
  Lock,
  Check,
  Loader2,
  Eye,
  EyeOff,
} from "lucide-react";
import Navbar from "@/components/layout/Navbar";

export default function AccountSettingsPage() {
  const [openSection, setOpenSection] = useState<"profile" | "password" | null>(null);

  const [form, setForm] = useState({
    fullName: "Chidubem Alex",
    email: "chokonkowo94@gmail.com",
    phone: "",
  });

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const [showPassword, setShowPassword] = useState({
    current: false,
    new: false,
    confirm: false,
  });

  const [isSaving, setIsSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [showLoadingScreen, setShowLoadingScreen] = useState(false);

  const toggleSection = (section: "profile" | "password") => {
    setOpenSection((prev) => (prev === section ? null : section));
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setSaved(false);
  };

  const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPasswordForm({ ...passwordForm, [e.target.name]: e.target.value });
  };

  const handleSaveProfile = async () => {
    setIsSaving(true);
    setSaved(false);
    await new Promise((resolve) => setTimeout(resolve, 1200));
    setIsSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleChangePassword = () => {
    setShowLoadingScreen(true);
  };

  useEffect(() => {
    if (showLoadingScreen) {
      const timer = setTimeout(() => {
        setShowLoadingScreen(false);
        setPasswordForm({
          currentPassword: "",
          newPassword: "",
          confirmPassword: "",
        });
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [showLoadingScreen]);

  return (
    <>
      <Suspense fallback={null}>
        <Navbar />
      </Suspense>

      <main className="settings-page">
        {/* Header */}
        <div className="settings-header">
          <Link href="/account" className="settings-back">
            <ChevronLeft size={18} />
            Back to Account
          </Link>

          <div className="eyebrow">ACCOUNT</div>
          <h1 className="settings-title">Settings</h1>
          <p className="settings-subtitle">
            Manage your personal information and security.
          </p>
        </div>

        {/* ===== ACCORDION CARDS ===== */}
        <div className="accordion-list">

          {/* ---------- PROFILE INFORMATION ---------- */}
          <div className={`accordion-card ${openSection === "profile" ? "open" : ""}`}>
            <button
              className="accordion-trigger"
              onClick={() => toggleSection("profile")}
            >
              <div className="accordion-left">
                <div className="accordion-icon">
                  <User size={18} />
                </div>
                <div>
                  <h3>Profile Information</h3>
                  <p>Name, email, phone number & photo</p>
                </div>
              </div>

              <motion.div
                animate={{ rotate: openSection === "profile" ? 180 : 0 }}
                transition={{ duration: 0.3 }}
              >
                <ChevronDown size={20} />
              </motion.div>
            </button>

            <AnimatePresence initial={false}>
              {openSection === "profile" && (
                <motion.div
                  className="accordion-content"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.4, ease: [0.4, 0, 0.2, 1] }}
                >
                  <div className="accordion-inner">
                    {/* Avatar */}
                    <div className="avatar-section">
                      <div className="avatar-wrapper">
                        <div className="avatar-circle">CA</div>
                        <motion.button
                          className="avatar-upload-btn"
                          whileTap={{ scale: 0.9 }}
                          whileHover={{ scale: 1.05 }}
                        >
                          <Camera size={15} />
                        </motion.button>
                      </div>
                      <div className="avatar-info">
                        <p className="avatar-name">Profile Photo</p>
                        <p className="avatar-hint">Click the camera to update</p>
                      </div>
                    </div>

                    {/* Form */}
                    <div className="settings-form">
                      <div className="form-group">
                        <label>
                          <User size={15} />
                          Full Name
                        </label>
                        <input
                          name="fullName"
                          value={form.fullName}
                          onChange={handleChange}
                          placeholder="Enter your full name"
                        />
                      </div>

                      <div className="form-group">
                        <label>
                          <Mail size={15} />
                          Email Address
                        </label>
                        <input
                          name="email"
                          type="email"
                          value={form.email}
                          onChange={handleChange}
                          placeholder="Enter your email"
                        />
                      </div>

                      <div className="form-group">
                        <label>
                          <Phone size={15} />
                          Phone Number
                        </label>
                        <input
                          name="phone"
                          type="tel"
                          value={form.phone}
                          onChange={handleChange}
                          placeholder="e.g. 0803 123 4567"
                        />
                      </div>
                    </div>

                    <div className="settings-actions">
                      <motion.button
                        className={`save-btn ${saved ? "saved" : ""}`}
                        onClick={handleSaveProfile}
                        disabled={isSaving}
                        whileTap={{ scale: 0.97 }}
                      >
                        {isSaving ? (
                          <>
                            <Loader2 size={17} className="spin" />
                            Saving...
                          </>
                        ) : saved ? (
                          <>
                            <Check size={17} />
                            Saved
                          </>
                        ) : (
                          "Save Changes"
                        )}
                      </motion.button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* ---------- CHANGE PASSWORD ---------- */}
          <div className={`accordion-card ${openSection === "password" ? "open" : ""}`}>
            <button
              className="accordion-trigger"
              onClick={() => toggleSection("password")}
            >
              <div className="accordion-left">
                <div className="accordion-icon">
                  <Lock size={18} />
                </div>
                <div>
                  <h3>Change Password</h3>
                  <p>Update your account password</p>
                </div>
              </div>

              <motion.div
                animate={{ rotate: openSection === "password" ? 180 : 0 }}
                transition={{ duration: 0.3 }}
              >
                <ChevronDown size={20} />
              </motion.div>
            </button>

            <AnimatePresence initial={false}>
              {openSection === "password" && (
                <motion.div
                  className="accordion-content"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.4, ease: [0.4, 0, 0.2, 1] }}
                >
                  <div className="accordion-inner">
                    <div className="settings-form">
                      {/* Current Password */}
                      <div className="form-group">
                        <label>
                          <Lock size={15} />
                          Current Password
                        </label>
                        <div className="password-input-wrapper">
                          <input
                            name="currentPassword"
                            type={showPassword.current ? "text" : "password"}
                            value={passwordForm.currentPassword}
                            onChange={handlePasswordChange}
                            placeholder="Enter current password"
                          />
                          <button
                            type="button"
                            className="password-toggle"
                            onClick={() =>
                              setShowPassword({
                                ...showPassword,
                                current: !showPassword.current,
                              })
                            }
                          >
                            {showPassword.current ? (
                              <EyeOff size={17} />
                            ) : (
                              <Eye size={17} />
                            )}
                          </button>
                        </div>
                      </div>

                      {/* New Password */}
                      <div className="form-group">
                        <label>
                          <Lock size={15} />
                          New Password
                        </label>
                        <div className="password-input-wrapper">
                          <input
                            name="newPassword"
                            type={showPassword.new ? "text" : "password"}
                            value={passwordForm.newPassword}
                            onChange={handlePasswordChange}
                            placeholder="Enter new password"
                          />
                          <button
                            type="button"
                            className="password-toggle"
                            onClick={() =>
                              setShowPassword({
                                ...showPassword,
                                new: !showPassword.new,
                              })
                            }
                          >
                            {showPassword.new ? (
                              <EyeOff size={17} />
                            ) : (
                              <Eye size={17} />
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Confirm Password */}
                      <div className="form-group">
                        <label>
                          <Lock size={15} />
                          Confirm New Password
                        </label>
                        <div className="password-input-wrapper">
                          <input
                            name="confirmPassword"
                            type={showPassword.confirm ? "text" : "password"}
                            value={passwordForm.confirmPassword}
                            onChange={handlePasswordChange}
                            placeholder="Confirm new password"
                          />
                          <button
                            type="button"
                            className="password-toggle"
                            onClick={() =>
                              setShowPassword({
                                ...showPassword,
                                confirm: !showPassword.confirm,
                              })
                            }
                          >
                            {showPassword.confirm ? (
                              <EyeOff size={17} />
                            ) : (
                              <Eye size={17} />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="settings-actions">
                      <motion.button
                        className="magnetic-btn"
                        onClick={handleChangePassword}
                        whileHover={{ scale: 1.03 }}
                        whileTap={{ scale: 0.95 }}
                        transition={{ type: "spring", stiffness: 400, damping: 17 }}
                      >
                        Update Password
                      </motion.button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </main>

      {/* Loading Screen */}
      <AnimatePresence>
        {showLoadingScreen && (
          <motion.div
            className="password-loading-screen"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div className="loading-content">
              <motion.div
                className="bouncing-ball"
                animate={{ y: [0, -40, 0] }}
                transition={{
                  duration: 0.6,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
              />
              <p className="loading-text">Updating your password...</p>
              <p className="loading-subtext">Please wait a moment</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}