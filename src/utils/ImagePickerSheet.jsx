// components/ImagePickerSheet.jsx
import React, { useEffect, useState } from "react";
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Pressable,
  Platform,
  Animated,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

/* ============================================================
   OPTIONS
   ============================================================ */
const OPTIONS = [
  {
    key: "camera",
    label: "Camera",
    subtitle: "Take a new photo",
    icon: "camera-outline",
    color: "#E85D75",
    bg: "#FDE8EC",
  },
  {
    key: "gallery",
    label: "Gallery",
    subtitle: "Choose from your photos",
    icon: "images-outline",
    color: "#4D7CFE",
    bg: "#E7EEFF",
  },
  {
    key: "document",
    label: "Files",
    subtitle: "Upload a document",
    icon: "document-text-outline",
    color: "#2DB47A",
    bg: "#E4F7EE",
  },
];

/* ============================================================
   MODULE-LEVEL CONTROLLER (lets non-component code open sheet)
   ============================================================ */
let _setPending = null;

export function requestPickerChoice() {
  return new Promise((resolve) => {
    if (_setPending) {
      _setPending({ resolve });
    } else {
      // Host not mounted — fail safe
      resolve(null);
    }
  });
}

/* ============================================================
   SHEET COMPONENT
   ============================================================ */
export function ImagePickerSheetHost() {
  const [pending, setPending] = useState(null);
  const [visible, setVisible] = useState(false);
  const slide = React.useRef(new Animated.Value(300)).current;

  // Register setter so external code can trigger
  useEffect(() => {
    _setPending = (p) => {
      setPending(p);
      setVisible(true);
    };
    return () => {
      _setPending = null;
    };
  }, []);

  // Animate in/out
  useEffect(() => {
    Animated.timing(slide, {
      toValue: visible ? 0 : 300,
      duration: visible ? 260 : 200,
      useNativeDriver: true,
    }).start();
  }, [visible]);

  const close = (choice = null) => {
    // resolve first so caller continues
    if (pending?.resolve) pending.resolve(choice);
    setPending(null);
    setVisible(false);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={() => close(null)}
      statusBarTranslucent
    >
      <Pressable style={styles.backdrop} onPress={() => close(null)}>
        <Animated.View
          style={[styles.sheetWrap, { transform: [{ translateY: slide }] }]}
        >
          <Pressable style={styles.sheet} onPress={() => {}}>
            <View style={styles.handle} />

            <View style={styles.headerIcon}>
              <Ionicons name="cloud-upload-outline" size={26} color="#4D7CFE" />
            </View>

            <Text style={styles.title}>Upload File</Text>
            <Text style={styles.subtitle}>
              Choose where to get your file from
            </Text>

            <View style={styles.options}>
              {OPTIONS.map((opt) => (
                <TouchableOpacity
                  key={opt.key}
                  style={styles.option}
                  activeOpacity={0.7}
                  onPress={() => close(opt.key)}
                >
                  <View
                    style={[styles.iconWrap, { backgroundColor: opt.bg }]}
                  >
                    <Ionicons name={opt.icon} size={22} color={opt.color} />
                  </View>
                  <View style={styles.optionText}>
                    <Text style={styles.optionLabel}>{opt.label}</Text>
                    <Text style={styles.optionSub}>{opt.subtitle}</Text>
                  </View>
                  <Ionicons
                    name="chevron-forward"
                    size={18}
                    color="#C4C4C4"
                  />
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity
              style={styles.cancelBtn}
              activeOpacity={0.7}
              onPress={() => close(null)}
            >
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
          </Pressable>
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

/* ============================================================
   STYLES
   ============================================================ */
const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.55)",
    justifyContent: "flex-end",
  },
  sheetWrap: { width: "100%" },
  sheet: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: Platform.OS === "ios" ? 34 : 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.15,
    shadowRadius: 24,
    elevation: 24,
  },
  handle: {
    width: 44,
    height: 5,
    borderRadius: 3,
    backgroundColor: "#E2E5EC",
    alignSelf: "center",
    marginBottom: 18,
  },
  headerIcon: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: "#EEF3FF",
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    marginBottom: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
    color: "#111827",
    textAlign: "center",
  },
  subtitle: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
    marginTop: 4,
    marginBottom: 22,
  },
  options: { gap: 10 },
  option: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: 16,
    backgroundColor: "#F7F8FA",
    borderWidth: 1,
    borderColor: "#EEF0F4",
  },
  iconWrap: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },
  optionText: { flex: 1 },
  optionLabel: { fontSize: 15.5, fontWeight: "600", color: "#111827" },
  optionSub: { fontSize: 12.5, color: "#6B7280", marginTop: 2 },
  cancelBtn: {
    marginTop: 14,
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: "#F0F1F4",
    alignItems: "center",
  },
  cancelText: { fontSize: 15.5, fontWeight: "600", color: "#4B5563" },
});