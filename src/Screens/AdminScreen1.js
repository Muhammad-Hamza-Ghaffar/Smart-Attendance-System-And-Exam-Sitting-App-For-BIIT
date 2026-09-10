import React, { useState } from "react";
import {
  SafeAreaView,
  Text,
  View,
  TouchableOpacity,
  StyleSheet,
  Image,
  StatusBar,
  ScrollView,
  Dimensions,
  ActivityIndicator,
  Alert,
  Pressable,
} from "react-native";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";
import MaterialIcons from "react-native-vector-icons/MaterialIcons";
import Ionicons from "react-native-vector-icons/Ionicons";
import { fetchApi } from '../services/api';
import * as DocumentPicker from '@react-native-documents/picker';

// ─────────────────────────────────────────
// Color constants
// ─────────────────────────────────────────
const GREEN_DARK  = "#176734";
const GREEN_MID   = "#0e7245";
const GREEN_CARD  = "#1c7a3e";
const WHITE       = "#ffffff";
const GRAY_TEXT   = "#6b7280";
const BLACK_TEXT  = "#111827";

// ─────────────────────────────────────────
// Data type options for the radio list
// ─────────────────────────────────────────
const DATA_TYPES = [
  { id: "teacher",   label: "Teacher",   icon: "account-tie-outline",  lib: "MaterialCommunityIcons" },
  { id: "student",   label: "Student",   icon: "account-outline",      lib: "MaterialCommunityIcons" },
  { id: "timetable", label: "Timetable", icon: "calendar-blank-outline",lib: "MaterialCommunityIcons" },
];

// ─────────────────────────────────────────
// Menu dropdown items
// ─────────────────────────────────────────
const MENU_ITEMS = [
  { title: "Import Data",    icon: "upload",           lib: "MaterialCommunityIcons" },
  { title: "View Timetable",   icon: "calendar-blank-outline",  lib: "MaterialCommunityIcons" },
  { title: "View Attendance",   icon: "chart-bar",         lib: "MaterialCommunityIcons" },
  { title: "Logout",            icon: "logout",            lib: "MaterialCommunityIcons", color: "#d32f2f" },
];

// ─────────────────────────────────────────
// Helper: render icon from MaterialCommunityIcons
// ─────────────────────────────────────────
const MCIcon = ({ name, size, color, style }) => (
  <MaterialCommunityIcons name={name} size={size} color={color} style={style} />
);

// ─────────────────────────────────────────
// Main Screen
// ─────────────────────────────────────────
const AdminScreen1_Dashboard = ({ navigation }) => {
  const handleLogout = () => {
    Alert.alert("Logout", "Are you sure you want to logout?", [
      { text: "Cancel", style: "cancel" },
      { 
        text: "Logout", 
        onPress: () => {
          navigation.reset({
            index: 0,
            routes: [{ name: "Login" }],
          });
        } 
      },
    ]);
  };
  const [menuOpen, setMenuOpen]         = useState(false);
  const [selectedType, setSelectedType] = useState("teacher"); 
  const [fileName, setFileName]         = useState(null);       
  const [fileUri, setFileUri]           = useState(null);
  const [fileType, setFileType]         = useState(null);
  const [importing, setImporting]       = useState(false);

  const handleBrowseFile = async () => {
    try {
      const res = await DocumentPicker.pick({
        type: [DocumentPicker.types.allFiles],
      });
      
      const file = res[0];
      setFileName(file.name);
      setFileUri(file.uri);
      setFileType(file.type);
    } catch (err) {
      if (DocumentPicker.isErrorWithCode(err) && err.code === DocumentPicker.errorCodes.OPERATION_CANCELED) {
        console.log("User cancelled the picker");
      } else {
        console.error("DocumentPicker Error:", err);
        Alert.alert("Error", "Failed to pick document");
      }
    }
  };

  const handleImport = async () => {
    if (!fileUri) {
        Alert.alert("Error", "Please select a file first");
        return;
    }

    try {
        setImporting(true);
        const formData = new FormData();
        
        formData.append('file', {
            uri: fileUri,
            name: fileName || 'upload.csv',
            type: fileType || 'text/csv',
        });

        const endpoint = `/api/admin/upload/${selectedType === 'teacher' ? 'teachers' : selectedType === 'student' ? 'students' : 'timetable'}`;
        const res = await fetchApi(endpoint, {
            method: 'POST',
            body: formData,
        });

        Alert.alert("Success", res.message || "Data imported successfully");
        setFileName(null);
        setFileUri(null);
    } catch (error) {
        console.error("Upload Error Detail:", error);
        Alert.alert("Error", error.message || "Failed to import data. Check backend.");
    } finally {
        setImporting(false);
    }
  };

  // Label for the import button changes based on selection
  const importLabel =
    selectedType === "teacher"
      ? "Import Teacher Data"
      : selectedType === "student"
      ? "Import Student Data"
      : "Import Timetable Data";

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />
      <ScrollView>
        <View style={styles.overlay}>

          {/* ── HEADER ── */}
          <View style={styles.headerContainer}>
            <View style={styles.logoWrapper}>
              <Image
                source={require("../assets/images/logo_biit.jpg")}
                style={styles.logo}
              />
              <View style={styles.textContainer}>
                <Text style={styles.instituteName}>
                  Barani Institute Of Information Technology
                </Text>
                <Text style={styles.attendancePortal}>Attendance Portal</Text>
              </View>
            </View>
          </View>

          {/* ── WHITE CARD ── */}
          <View style={styles.card}>

            {/* ── Menu Button (top-left, no green bar) ── */}
            <View style={styles.menuSection}>
              <TouchableOpacity
                style={styles.menuButton}
                onPress={() => setMenuOpen(!menuOpen)}
              >
                <MCIcon name="menu" size={20} color={WHITE} style={{ marginRight: 6 }} />
                <Text style={styles.menuButtonText}>Menu</Text>
              </TouchableOpacity>

              {/* Dropdown */}
              {menuOpen && (
                <View style={styles.dropdown}>
                  {MENU_ITEMS.map((item, index) => (
                    <Pressable
                      key={index}
                      style={({ pressed }) => [
                        styles.dropdownItem,
                        pressed && styles.dropdownItemPressed,
                      ]}
                    onPress={() => {
                        setMenuOpen(false);
                        if (item.title === "Logout") {
                          handleLogout();
                        }
                      }}
                    >
                      <MCIcon name={item.icon} size={20} color={item.color || WHITE} style={{ marginRight: 12 }} />
                      <Text style={[styles.dropdownText, item.color && { color: item.color }]}>{item.title}</Text>
                    </Pressable>
                  ))}
                </View>
              )}
            </View>

            {/* ── Page Title ── */}
            <Text style={styles.pageTitle}>Admin Dashboard</Text>

            {/* ── Import Data Section ── */}
            <Text style={styles.sectionTitle}>Import Data</Text>
            <Text style={styles.sectionSubtitle}>Select Data Type</Text>

            {/* Radio Options */}
            {DATA_TYPES.map((type) => {
              const isSelected = selectedType === type.id;
              return (
                <TouchableOpacity
                  key={type.id}
                  style={[styles.radioRow, isSelected && styles.radioRowSelected]}
                  onPress={() => setSelectedType(type.id)}
                  activeOpacity={0.7}
                >
                  {/* Radio circle */}
                  <View style={styles.radioCircleOuter}>
                    {isSelected && <View style={styles.radioCircleInner} />}
                  </View>

                  {/* Icon */}
                  <MCIcon
                    name={type.icon}
                    size={22}
                    color={GREEN_MID}
                    style={{ marginRight: 10 }}
                  />

                  {/* Label */}
                  <Text style={styles.radioLabel}>{type.label}</Text>
                </TouchableOpacity>
              );
            })}

            {/* ── File Upload Box ── */}
            <View style={styles.uploadBox}>
              {/* Document icon */}
              <MCIcon name="file-document-outline" size={60} color={GREEN_MID} />

              {/* Browse File button */}
              <TouchableOpacity style={styles.browseButton} onPress={handleBrowseFile}>
                <MCIcon name="upload" size={16} color={GREEN_MID} style={{ marginRight: 6 }} />
                <Text style={styles.browseText}>Browse File</Text>
              </TouchableOpacity>

              {/* Show file name if picked, otherwise show supported formats */}
              <Text style={styles.uploadHint}>
                {fileName
                  ? `Selected: ${fileName}`
                  : "Supported formats: CSV, Excel (.xlsx, .xls)"}
              </Text>
            </View>

            {/* ── Import Button ── */}
            <TouchableOpacity 
                style={[styles.importButton, importing && { opacity: 0.7 }]} 
                onPress={handleImport}
                disabled={importing}
            >
              {importing ? (
                  <ActivityIndicator color={WHITE} style={{ marginRight: 8 }} />
              ) : (
                  <MCIcon name="upload" size={18} color={WHITE} style={{ marginRight: 8 }} />
              )}
              <Text style={styles.importButtonText}>{importing ? "Importing..." : importLabel}</Text>
            </TouchableOpacity>

          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default AdminScreen1_Dashboard;

// ─────────────────────────────────────────
// Styles
// ─────────────────────────────────────────
const styles = StyleSheet.create({

  // ── Screen ──
  container: {
    flex: 1,
    backgroundColor: GREEN_DARK,
  },
  overlay: {
    flex: 1,
    paddingHorizontal: 15,
    paddingTop: 50,
    backgroundColor: GREEN_DARK,
  },

  // ── Header ──
  headerContainer: {
    width: "100%",
    marginBottom: 35,
    backgroundColor: GREEN_CARD,
    borderRadius: 15,
    overflow: "hidden",
  },
  logoWrapper: {
    flexDirection: "row",
    alignItems: "center",
    padding: 15,
    paddingLeft: 25,
  },
  logo: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: WHITE,
    marginRight: 8,
  },
  textContainer: { flex: 1 },
  instituteName: {
    fontSize: 16,
    fontWeight: "bold",
    color: WHITE,
  },
  attendancePortal: {
    fontSize: 14,
    color: WHITE,
    fontWeight: "bold",
  },

  // ── White card ──
  card: {
    width: "100%",
    backgroundColor: WHITE,
    borderRadius: 12,
    paddingHorizontal: 20,
    paddingBottom: 30,
    paddingTop: 20,
    alignSelf: "center",
  },

  // ── Menu button + dropdown ──
  menuSection: {
    marginBottom: 18,
    zIndex: 10,           // keep dropdown above other elements
  },
  menuButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: GREEN_MID,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 25,     // pill shape like screenshot
    alignSelf: "flex-start",
  },
  menuButtonText: {
    color: WHITE,
    fontSize: 15,
    fontWeight: "600",
  },
  dropdown: {
    backgroundColor: "#2a8c4a",
    borderRadius: 10,
    marginTop: 6,
    paddingVertical: 6,
    elevation: 6,
    width: "100%",
  },
  dropdownItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 8,
  },
  dropdownItemPressed: {
    backgroundColor: GREEN_CARD,
  },
  dropdownText: {
    color: WHITE,
    fontSize: 15,
  },

  // ── Page title ──
  pageTitle: {
    fontSize: 26,
    fontWeight: "bold",
    color: GREEN_MID,
    marginBottom: 20,
  },

  // ── Section headings ──
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: BLACK_TEXT,
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 13,
    color: GRAY_TEXT,
    marginBottom: 12,
  },

  // ── Radio option row ──
  radioRow: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 10,
    paddingVertical: 13,
    paddingHorizontal: 14,
    marginBottom: 10,
    backgroundColor: WHITE,
  },
  radioRowSelected: {
    borderColor: GREEN_MID,
    backgroundColor: "#f0faf4",
  },

  // Outer circle
  radioCircleOuter: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: GREEN_MID,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  // Inner filled dot (shown only when selected)
  radioCircleInner: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: GREEN_MID,
  },

  radioLabel: {
    fontSize: 15,
    color: BLACK_TEXT,
    fontWeight: "500",
  },

  // ── Upload box ──
  uploadBox: {
    borderWidth: 1.5,
    borderColor: GREEN_MID,
    borderStyle: "dashed",
    borderRadius: 12,
    alignItems: "center",
    paddingVertical: 28,
    marginTop: 16,
    marginBottom: 20,
    backgroundColor: "#f9fefb",
  },
  browseButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ede9fe",   // light purple tint — matches screenshot
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingVertical: 9,
    marginTop: 14,
    marginBottom: 10,
  },
  browseText: {
    color: GREEN_MID,
    fontSize: 14,
    fontWeight: "600",
  },
  uploadHint: {
    fontSize: 12,
    color: GRAY_TEXT,
    textAlign: "center",
    paddingHorizontal: 20,
  },

  // ── Import button ──
  importButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: GREEN_MID,
    borderRadius: 10,
    paddingVertical: 14,
  },
  importButtonText: {
    color: WHITE,
    fontSize: 15,
    fontWeight: "700",
  },
});