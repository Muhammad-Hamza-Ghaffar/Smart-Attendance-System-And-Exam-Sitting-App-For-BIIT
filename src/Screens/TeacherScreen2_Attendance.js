import React, { useState } from "react";
import {
  SafeAreaView,
  Text,
  View,
  TouchableOpacity,
  StyleSheet,
  Image,
  StatusBar,
  Alert,
  ScrollView,
} from "react-native";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";
import MaterialIcons from "react-native-vector-icons/MaterialIcons";
import Ionicons from "react-native-vector-icons/Ionicons";
import { getTodayDateString, getTodayDayName, getSessionUser } from "../services/api";
// react-native-image-picker is loaded lazily via require() to avoid native module init errors

// ─────────────────────────────────────────
// Colors
// ─────────────────────────────────────────
const GREEN_DARK  = "#176734";
const GREEN_MID   = "#0e7245";
const WHITE       = "#ffffff";
const GRAY_TEXT   = "#6b7280";
const BLACK_TEXT  = "#111827";
const RED         = "#dc2626";

// ─────────────────────────────────────────
// Student Card
// ─────────────────────────────────────────
const StudentCard = ({ student, editMode, onToggle }) => {
  const isPresent = student.status === "Present";

  return (
    <View style={styles.studentCard}>
      {/* Left: student info */}
      <View style={styles.cardLeft}>
        <Text style={styles.studentName}>{student.name}</Text>
        <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap" }}>
          <Text style={styles.studentRoll}>{student.roll}</Text>
          {student.section ? (
            <View style={{ backgroundColor: "#f3f4f6", paddingHorizontal: 5, paddingVertical: 1, borderRadius: 4, marginLeft: 6, borderWidth: 1, borderColor: "#e5e7eb" }}>
              <Text style={{ fontSize: 10, color: "#4b5563", fontWeight: "bold" }}>{student.section}</Text>
            </View>
          ) : null}
        </View>
      </View>

      {/* Right: P / A badge */}
      <TouchableOpacity
        style={[
          styles.badge,
          isPresent ? styles.badgePresent : styles.badgeAbsent,
          !editMode && styles.badgeDisabled,
        ]}
        onPress={() => editMode && onToggle(student.id)}
        activeOpacity={editMode ? 0.7 : 1}
      >
        <Text style={styles.badgeText}>{isPresent ? "P" : "A"}</Text>
      </TouchableOpacity>
    </View>
  );
};

// ─────────────────────────────────────────
// Main Screen
// ─────────────────────────────────────────
const TeacherScreen2_Attendance = ({ route, navigation }) => {
  const { secId, subject, section, date, user, timetableId, timeSlot, slotLabel, slotType, coTeacherName, isCombineTeachers, myRole, seniorTeacher, juniorTeacher } = route.params || {};
  const currentUser = user || (typeof getSessionUser === 'function' ? getSessionUser() : null);
  const [students, setStudents] = useState([]);
  const [editMode, setEditMode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [proofImages, setProofImages] = useState([]); // [{ uri, fileName, type }]
  const [imageUploading, setImageUploading] = useState(false);
  const [isPreviouslyMarked, setIsPreviouslyMarked] = useState(false);

  const targetDateStr = getTodayDateString(date);

  const formatDisplayDate = (dVal) => {
    try {
      const dStr = getTodayDateString(dVal);
      const parts = dStr.split('-');
      if (parts.length === 3) {
        const d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10), 12, 0, 0);
        const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        return `${days[d.getDay()]}, ${months[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
      }
      return dStr;
    } catch {
      return String(dVal || 'Today');
    }
  };

  React.useEffect(() => {
    if (!secId) return;
    const fetchStudents = async () => {
      try {
        setLoading(true);
        const { fetchApi } = require('../services/api');

        // Fetch students and section attendance history in parallel
        const [studentRes, attRes] = await Promise.allSettled([
          fetchApi(`/api/teacher/section/${secId}/students`),
          fetchApi(`/api/attendance/section/${secId}`)
        ]);

        const rawStudents = studentRes.status === 'fulfilled' && Array.isArray(studentRes.value)
          ? studentRes.value
          : [];

        const sectionAtt = attRes.status === 'fulfilled' && Array.isArray(attRes.value)
          ? attRes.value
          : [];

        // Check if attendance was already recorded for this specific date and timetable slot
        let recorded = false;
        const statusMap = {};

        sectionAtt.forEach(st => {
          if (Array.isArray(st.Attendance)) {
            const match = st.Attendance.find(a => {
              const matchDate = a.Date && a.Date.split('T')[0] === targetDateStr;
              if (!matchDate) return false;
              const aTtId = a.TimetableId || a.timetable_id;
              if (timetableId && aTtId) {
                return String(aTtId) === String(timetableId);
              }
              if (timetableId && !aTtId) {
                return false;
              }
              return !timetableId;
            });
            if (match) {
              recorded = true;
              statusMap[st.StudentId] = match.Status;
            }
          }
        });

        setIsPreviouslyMarked(recorded);
        if (!recorded) {
          setEditMode(true);
        }

        const formattedStudents = rawStudents.map(s => ({
          id: String(s.StudentId),
          name: s.Name,
          roll: String(s.StudentId), // StudentId is in "23-Arid-XXXX" format
          section: s.Section || s.SectionName || s.SecName || "",
          status: statusMap[s.StudentId] || "Present"
        }));

        formattedStudents.sort((a, b) => {
          const secA = (a.section || "").toLowerCase();
          const secB = (b.section || "").toLowerCase();
          if (secA !== secB) return secA.localeCompare(secB);
          return (a.roll || "").localeCompare(b.roll || "");
        });

        setStudents(formattedStudents);
      } catch (error) {
        console.error("Failed to fetch students:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchStudents();
  }, [secId, date, timetableId]);

  // Calculate attendance counts
  const presentCount = students.filter(s => s.status === "Present").length;
  const absentCount = students.filter(s => s.status === "Absent").length;
  const totalCount = students.length;

  const toggleStatus = (id) => {
    setStudents((prev) =>
      prev.map((s) =>
        s.id === id
          ? { ...s, status: s.status === "Present" ? "Absent" : "Present" }
          : s
      )
    );
  };

  // ─── Photo Picker ───────────────────────
  // Uses @react-native-documents/picker for gallery (works on emulator + real device).
  // Uses launchCamera for camera on real device; falls back to file picker on emulator.

  const openFilePicker = async () => {
    try {
      // Use named export pick() — allows multi-selection
      const { pick, isCancel } = require('@react-native-documents/picker');

      const results = await pick({
        type: ["image/jpeg", "image/jpg", "image/png", "image/gif", "image/*"],
        allowMultiSelection: true,
        mode: 'import',
      });

      if (Array.isArray(results) && results.length > 0) {
        const newItems = results.map((file, idx) => ({
          uri: file.uri,
          fileName: file.name || `proof_${Date.now()}_${idx + 1}.jpg`,
          type: file.type || "image/jpeg",
        }));
        setProofImages(prev => [...prev, ...newItems]);
      }
    } catch (e) {
      // Ignore user-cancelled action
      const { isCancel } = require('@react-native-documents/picker');
      if (isCancel && isCancel(e)) return;
      if (e?.code === 'DOCUMENT_PICKER_CANCELED' || e?.message?.toLowerCase().includes('cancel')) return;
      console.error("File picker error:", e);
      Alert.alert("Error", "Could not open file browser. Please try again.");
    }
  };

  const handlePickFromGallery = () => {
    // Open OS file browser — allows selecting multiple photos
    openFilePicker();
  };

  const handleTakePhoto = async () => {
    // On a real physical device: uses the native camera.
    // On emulator: camera is unavailable, so falls back to file browser automatically.
    try {
      const imagePicker = require('react-native-image-picker');
      const launchCameraFn = imagePicker?.launchCamera;

      // If the native function isn't available at all, go straight to file picker
      if (!launchCameraFn) {
        await openFilePicker();
        return;
      }

      // Wrap callback-style launchCamera in a Promise so we can await & handle all cases
      const result = await new Promise((resolve) => {
        launchCameraFn(
          { mediaType: "photo", quality: 0.8, includeBase64: false, saveToPhotos: false },
          (response) => {
            if (!response || response.errorCode) {
              // Camera failed (e.g., emulator has no camera) — signal fallback
              resolve({ fallback: true });
            } else if (response.didCancel) {
              resolve({ cancelled: true });
            } else {
              const asset = response.assets?.[0];
              resolve({ asset });
            }
          }
        );
      });

      if (result.fallback) {
        // Camera unavailable — open file browser instead
        await openFilePicker();
      } else if (result.asset) {
        setProofImages(prev => [
          ...prev,
          {
            uri: result.asset.uri,
            fileName: result.asset.fileName || `proof_${Date.now()}_${prev.length + 1}.jpg`,
            type: result.asset.type || "image/jpeg",
          }
        ]);
      }
    } catch (e) {
      console.warn("Camera unavailable, using file picker:", e.message);
      await openFilePicker();
    }
  };

  const showImageSourceOptions = () => {
    Alert.alert(
      "Attach Class Photo(s)",
      "Choose how to add proof photos (you can add multiple photos):",
      [
        {
          text: "📷  Take Photo with Camera",
          onPress: handleTakePhoto,
        },
        {
          text: "🖼️  Choose from Gallery",
          onPress: handlePickFromGallery,
        },
        {
          text: "Cancel",
          style: "cancel",
        },
      ]
    );
  };

  const removeSingleProofImage = (index) => {
    setProofImages(prev => prev.filter((_, i) => i !== index));
  };

  const removeAllProofImages = () => {
    Alert.alert(
      "Remove All Photos",
      "Are you sure you want to remove all attached proof photos?",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Remove All", style: "destructive", onPress: () => setProofImages([]) },
      ]
    );
  };

  // ─── Upload proof images (Handles Multiple Photos) ─────
  const uploadProofImages = async (secIdVal, attDate) => {
    if (!proofImages || proofImages.length === 0) return null;
    try {
      setImageUploading(true);
      const { BASE_URL } = require('../services/api');
      const formData = new FormData();
      
      proofImages.forEach((img, idx) => {
        formData.append("proof", {
          uri: img.uri,
          name: img.fileName || `proof_${Date.now()}_${idx + 1}.jpg`,
          type: img.type || "image/jpeg",
        });
      });

      formData.append("secId", String(secIdVal));
      formData.append("date", attDate);
      if (timetableId) {
        formData.append("timetableId", String(timetableId));
      }
      const effectiveUser = currentUser || user;
      if (effectiveUser && (effectiveUser.Tid || effectiveUser.tid || effectiveUser.id)) {
        formData.append("tid", String(effectiveUser.Tid || effectiveUser.tid || effectiveUser.id));
      }

      const response = await fetch(`${BASE_URL}/api/attendance/proof`, {
        method: "POST",
        body: formData,
        headers: {
          Accept: "application/json",
        },
      });

      const text = await response.text();
      let data;
      try { data = JSON.parse(text); } catch { data = { message: text }; }
      if (!response.ok) {
        return { error: data?.message || `HTTP ${response.status}: Failed to upload proof photos` };
      }
      return data;
    } catch (error) {
      console.error("Proof upload error:", error);
      return { error: error.message || "Failed to upload proof photos" };
    } finally {
      setImageUploading(false);
    }
  };

  // ─── Save attendance ─────────────────────
  const handleSaveAttendance = () => {
    if (!students || students.length === 0) {
      Alert.alert("No Students", "There are no enrolled students in this section to mark attendance for.");
      return;
    }

    const attDate = getTodayDateString(date);

    // 7-day locking check
    const classD = new Date(attDate);
    const today = new Date(getTodayDateString());
    const daysPassed = Math.floor((today - classD) / (1000 * 60 * 60 * 24));
    if (daysPassed > 7) {
      Alert.alert("Attendance Locked", "This class is older than 7 days. Attendance is permanently locked and cannot be saved.");
      return;
    }
    if (daysPassed < -1) {
      Alert.alert("Invalid Date", "Attendance cannot be marked for future dates.");
      return;
    }

    Alert.alert(
      "Save Attendance",
      `Present: ${presentCount}\nAbsent: ${absentCount}\nTotal: ${totalCount}\n\nDo you want to save this attendance?`,
      [
        { text: "Cancel", style: "cancel" },
        { 
          text: "Save", 
          onPress: async () => {
              try {
                const { fetchApi } = require('../services/api');
                const { generateSectionAttendanceHash } = require('../utils/crypto');

                // Convert whole section attendance to SHA-256 hash
                const sha256Hash = generateSectionAttendanceHash(secId, attDate, students);

                const payload = {
                   SecId: secId,
                   Date: attDate,
                   TimetableId: timetableId ? parseInt(timetableId, 10) : null,
                   TimeSlot: timeSlot || null,
                   HashData: sha256Hash,
                   Students: students.map(s => ({
                      StudentId: String(s.id),
                      Status: s.status
                   }))
                };
                
                const responseData = await fetchApi('/api/attendance/mark', {
                   method: 'POST',
                   body: JSON.stringify(payload)
                });

                // Upload proof images if attached
                let proofError = null;
                if (proofImages.length > 0) {
                  const proofRes = await uploadProofImages(secId, attDate);
                  if (proofRes?.error) {
                    proofError = proofRes.error;
                  }
                }
                
                let blockDetails = "";
                if (responseData && responseData.bid) {
                  const shortHash = responseData.hash_data ? `${responseData.hash_data.substring(0, 16)}...` : `${sha256Hash.substring(0, 16)}...`;
                  blockDetails = `\n\n🔒 SHA-256 Block #${responseData.bid}\nHash: ${shortHash}`;
                  if (responseData.previous_bid) {
                    blockDetails += `\nPrevious Block ID: #${responseData.previous_bid}`;
                  }
                }

                const proofStatusText = proofImages.length > 0
                  ? (proofError ? `\n\n⚠️ Note: Attendance saved, but photo proof upload issue: ${proofError}` : ` with ${proofImages.length} proof photo(s)!`)
                  : " successfully!";

                Alert.alert(
                  "Success",
                  `Attendance saved${proofStatusText}${blockDetails}`,
                  [{ text: "OK", onPress: () => navigation.goBack() }]
                );
             } catch (error) {
                Alert.alert("Error", error.message || "Failed to save attendance");
                console.error("Save attendance error:", error);
             }
          }
        }
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={GREEN_DARK} />

      {/* ── HEADER ── */}
      <View style={styles.header}>
        <Image
          source={require("../assets/images/logo_biit.jpg")}
          style={styles.logo}
          resizeMode="contain"
        />
        <View style={styles.headerTextWrap}>
          <Text style={styles.instituteName}>
            Barani Institute Of Information Technology
          </Text>
          <Text style={styles.portalLabel}>Attendance Portal</Text>
        </View>
      </View>

      {/* ── WHITE CARD ── */}
      <ScrollView style={styles.cardScroll} contentContainerStyle={styles.cardContent}>

        {/* Row 1: Back */}
        <TouchableOpacity style={styles.backRow} onPress={() => navigation.goBack()}>
          <MaterialCommunityIcons name="arrow-left" size={20} color={GREEN_MID} />
          <Text style={styles.backText}>Back</Text>
        </TouchableOpacity>

        {/* Row 2: Edit Mode pill + red logout icon */}
        <View style={styles.actionRow}>
          <TouchableOpacity
            style={[
              styles.editModeBtn,
              editMode && styles.editModeBtnActive,
            ]}
            onPress={() => setEditMode(!editMode)}
            activeOpacity={0.8}
          >
            <MaterialCommunityIcons
              name="pencil-outline"
              size={15}
              color={editMode ? WHITE : GRAY_TEXT}
              style={{ marginRight: 5 }}
            />
            <Text style={[styles.editModeTxt, editMode && styles.editModeTxtActive]}>
              Edit Mode
            </Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.logoutBtn} onPress={() => navigation.replace("Login")}>
            <MaterialCommunityIcons name="logout" size={18} color={WHITE} />
          </TouchableOpacity>
        </View>

        {/* Title */}
        <Text style={styles.pageTitle}>Mark Attendance</Text>
        <Text style={styles.pageSubtitle}>
          {subject} • {section} • {slotLabel || (slotType === "Lab" ? "Lab" : "Lecture")}
        </Text>

        {isCombineTeachers && (
          <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#ecfdf5', borderWidth: 1, borderColor: '#a7f3d0', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4, alignSelf: 'flex-start', marginTop: 4, marginBottom: 8 }}>
            <Ionicons name="person-circle-outline" size={14} color="#047857" style={{ marginRight: 5 }} />
            <Text style={{ fontSize: 12, color: '#047857', fontWeight: 'bold' }}>
              {myRole === "Senior Teacher"
                ? `${juniorTeacher || coTeacherName || "Junior Lecturer"} (Junior Lecturer)`
                : `${seniorTeacher || coTeacherName || "Senior Teacher"} (Senior Teacher)`}
            </Text>
          </View>
        )}

        {/* Date Display Pill */}
        <View style={styles.datePillRow}>
          <MaterialCommunityIcons name="calendar-month-outline" size={16} color={GREEN_MID} />
          <Text style={styles.datePillText}>
            {formatDisplayDate(targetDateStr)}
          </Text>
          {timeSlot ? (
            <>
              <Text style={{ color: GREEN_MID, opacity: 0.5 }}>•</Text>
              <MaterialCommunityIcons name="clock-outline" size={15} color={GREEN_MID} />
              <Text style={[styles.datePillText, { fontWeight: "700" }]}>
                {timeSlot}
              </Text>
            </>
          ) : null}
        </View>

        {isPreviouslyMarked && (
          <View style={styles.markedNoticeBox}>
            <MaterialCommunityIcons name="check-circle" size={16} color="#059669" />
            <Text style={styles.markedNoticeText}>
              Attendance was recorded for this {timeSlot ? `slot (${timeSlot})` : "date"}. Enable Edit Mode to update.
            </Text>
          </View>
        )}

        {/* Edit mode hint */}
        {!editMode && (
          <View style={styles.hintBox}>
            <MaterialCommunityIcons name="information-outline" size={15} color={GRAY_TEXT} />
            <Text style={styles.hintText}>
              Enable Edit Mode to mark attendance
            </Text>
          </View>
        )}

        {/* ── STUDENT LIST ── */}
        {loading ? (
          <Text style={{ textAlign: 'center', marginVertical: 20 }}>Loading Students...</Text>
        ) : (
          students.map((item) => (
            <StudentCard
              key={item.id}
              student={item}
              editMode={editMode}
              onToggle={toggleStatus}
            />
          ))
        )}

        {/* ── ATTENDANCE SUMMARY CARDS ── */}
        <View style={styles.summaryContainer}>
          {/* Present Card */}
          <View style={[styles.summaryCard, styles.presentSummaryCard]}>
            <MaterialCommunityIcons name="check-circle" size={28} color={GREEN_MID} />
            <Text style={styles.summaryLabel}>Present</Text>
            <Text style={styles.summaryNumber}>{presentCount}</Text>
          </View>

          {/* Absent Card */}
          <View style={[styles.summaryCard, styles.absentSummaryCard]}>
            <MaterialCommunityIcons name="close-circle" size={28} color={RED} />
            <Text style={styles.summaryLabel}>Absent</Text>
            <Text style={styles.summaryNumber}>{absentCount}</Text>
          </View>

          {/* Total Card */}
          <View style={[styles.summaryCard, styles.totalSummaryCard]}>
            <MaterialCommunityIcons name="account-group" size={28} color="#2196F3" />
            <Text style={styles.summaryLabel}>Total</Text>
            <Text style={styles.summaryNumber}>{totalCount}</Text>
          </View>
        </View>

        {/* ── PROOF PHOTO ATTACHMENT SECTION ── */}
        <View style={styles.proofSection}>
          {/* Section Header */}
          <View style={styles.proofHeaderRow}>
            <View style={styles.proofHeaderLeft}>
              <MaterialIcons name="add-a-photo" size={22} color={GREEN_MID} />
              <Text style={styles.proofHeaderTitle}>Attach Class Photo</Text>
            </View>
            <View style={styles.proofBadge}>
              <Text style={styles.proofBadgeText}>Proof</Text>
            </View>
          </View>
          <Text style={styles.proofSubtitle}>
            Attach a photo of the class as proof of attendance. You can use your camera or choose from gallery.
          </Text>

          {/* Image Preview (Supports Multiple Photos) */}
          {proofImages.length > 0 ? (
            <View style={styles.imagePreviewContainer}>
              <View style={styles.multiPhotoHeaderRow}>
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <MaterialIcons name="check-circle" size={18} color="#22c55e" style={{ marginRight: 6 }} />
                  <Text style={styles.multiPhotoCountText}>
                    {proofImages.length} Photo{proofImages.length > 1 ? "s" : ""} Attached
                  </Text>
                </View>
                <TouchableOpacity onPress={removeAllProofImages}>
                  <Text style={styles.clearAllPhotosText}>Clear All</Text>
                </TouchableOpacity>
              </View>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.multiPhotoScroll}>
                {proofImages.map((img, pIdx) => (
                  <View key={pIdx} style={styles.multiPhotoCard}>
                    <Image source={{ uri: img.uri }} style={styles.multiPhotoThumbnail} resizeMode="cover" />
                    <View style={styles.photoIndexBadge}>
                      <Text style={styles.photoIndexBadgeText}>#{pIdx + 1}</Text>
                    </View>
                    <TouchableOpacity
                      style={styles.deletePhotoChipBtn}
                      onPress={() => removeSingleProofImage(pIdx)}
                      activeOpacity={0.7}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Ionicons name="close-circle" size={20} color={RED} />
                    </TouchableOpacity>
                  </View>
                ))}
              </ScrollView>
            </View>
          ) : (
            <View style={styles.imagePlaceholder}>
              <MaterialIcons name="add-photo-alternate" size={52} color="#94a3b8" />
              <Text style={styles.imagePlaceholderTitle}>No photo attached</Text>
              <Text style={styles.imagePlaceholderSub}>
                Tap a button below to attach class photo(s)
              </Text>
            </View>
          )}

          {/* Picker Buttons */}
          <View style={styles.pickerBtnsRow}>
            <TouchableOpacity
              style={styles.cameraBtn}
              onPress={handleTakePhoto}
              activeOpacity={0.85}
            >
              <MaterialIcons name="camera-alt" size={20} color={WHITE} style={{ marginRight: 8 }} />
              <Text style={styles.cameraBtnText}>Camera</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.galleryBtn}
              onPress={handlePickFromGallery}
              activeOpacity={0.85}
            >
              <MaterialIcons name="photo-library" size={20} color={GREEN_MID} style={{ marginRight: 8 }} />
              <Text style={styles.galleryBtnText}>Gallery</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* ── SAVE BUTTON ── */}
        <TouchableOpacity 
          style={[styles.saveButton, imageUploading && { opacity: 0.7 }]} 
          onPress={handleSaveAttendance}
          activeOpacity={0.8}
          disabled={imageUploading}
        >
          <MaterialCommunityIcons name="content-save" size={20} color={WHITE} style={{ marginRight: 8 }} />
          <Text style={styles.saveButtonText}>
            {imageUploading ? "Uploading Proof..." : "Save Attendance"}
          </Text>
        </TouchableOpacity>

      </ScrollView>
    </SafeAreaView>
  );
};

export default TeacherScreen2_Attendance;

// ─────────────────────────────────────────
// Styles
// ─────────────────────────────────────────
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: GREEN_DARK,
  },

  // Header
  header: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#1c7a3e",
    paddingHorizontal: 16,
    paddingTop: 20,
    marginTop: 45,
    paddingBottom: 10,
  },
  logo: {
    width: 54,
    height: 54,
    borderRadius: 27,
    marginRight: 10,
    backgroundColor: WHITE,
  },
  headerTextWrap: { flex: 1 },
  instituteName: {
    fontSize: 15,
    fontWeight: "bold",
    color: WHITE,
  },
  portalLabel: {
    fontSize: 13,
    color: WHITE,
    marginTop: 2,
  },

  // Scrollable card area
  cardScroll: {
    flex: 1,
    backgroundColor: WHITE,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    marginTop: 12,
  },
  cardContent: {
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 30,
  },

  // Back row
  backRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 12,
  },
  backText: {
    fontSize: 17,
    color: GREEN_MID,
    fontWeight: "600",
  },

  // Edit Mode + logout row
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 16,
  },

  // Edit Mode pill
  editModeBtn: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: "#d1d5db",
    borderRadius: 20,
    paddingVertical: 8,
    paddingHorizontal: 16,
    backgroundColor: WHITE,
  },
  editModeBtnActive: {
    backgroundColor: GREEN_MID,
    borderColor: GREEN_MID,
  },
  editModeTxt: {
    fontSize: 14,
    color: GRAY_TEXT,
    fontWeight: "500",
  },
  editModeTxtActive: {
    color: WHITE,
    fontWeight: "700",
  },

  // Red logout circle
  logoutBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: RED,
    justifyContent: "center",
    alignItems: "center",
  },

  // Page title
  pageTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: GREEN_MID,
    marginBottom: 4,
  },
  pageSubtitle: {
    fontSize: 13,
    color: GRAY_TEXT,
    marginBottom: 10,
  },

  // Hint shown when edit mode is off
  hintBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#f9fafb",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 12,
  },
  hintText: {
    fontSize: 13,
    color: GRAY_TEXT,
  },

  // Student card
  studentCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: WHITE,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#95959599",
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 2,
  },
  cardLeft: {
    flex: 1,
    marginRight: 12,
  },
  studentName: {
    fontSize: 15,
    fontWeight: "600",
    color: BLACK_TEXT,
    marginBottom: 3,
  },
  studentRoll: {
    fontSize: 13,
    color: GRAY_TEXT,
  },

  // P / A badge
  badge: {
    width: 42,
    height: 42,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  badgePresent: { backgroundColor: GREEN_MID },
  badgeAbsent: { backgroundColor: RED },
  badgeDisabled: { opacity: 0.45 },
  badgeText: {
    color: WHITE,
    fontSize: 16,
    fontWeight: "700",
  },

  // Summary Cards
  summaryContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 10,
    marginBottom: 20,
    gap: 12,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: WHITE,
    borderRadius: 12,
    paddingVertical: 2,
    paddingHorizontal: 8,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#e5e7eb",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  presentSummaryCard: { borderTopWidth: 3, borderTopColor: GREEN_MID },
  absentSummaryCard: { borderTopWidth: 3, borderTopColor: RED },
  totalSummaryCard: { borderTopWidth: 3, borderTopColor: "#2196F3" },
  summaryLabel: {
    fontSize: 12,
    color: GRAY_TEXT,
    marginTop: 6,
    marginBottom: 4,
    fontWeight: "500",
  },
  summaryNumber: {
    fontSize: 22,
    fontWeight: "bold",
    color: BLACK_TEXT,
  },

  // ── PROOF SECTION ──────────────────────
  proofSection: {
    backgroundColor: "#f8fafc",
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: "#e2e8f0",
    padding: 16,
    marginBottom: 20,
  },
  proofHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  proofHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  proofHeaderTitle: {
    fontSize: 17,
    fontWeight: "bold",
    color: BLACK_TEXT,
  },
  proofBadge: {
    backgroundColor: "#dcfce7",
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 20,
  },
  proofBadgeText: {
    fontSize: 12,
    color: GREEN_MID,
    fontWeight: "700",
  },
  proofSubtitle: {
    fontSize: 12,
    color: GRAY_TEXT,
    marginBottom: 14,
    lineHeight: 18,
  },

  // Image placeholder
  imagePlaceholder: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#f1f5f9",
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#cbd5e1",
    borderStyle: "dashed",
    paddingVertical: 28,
    marginBottom: 14,
  },
  imagePlaceholderTitle: {
    fontSize: 15,
    fontWeight: "600",
    color: "#64748b",
    marginTop: 10,
    marginBottom: 4,
  },
  imagePlaceholderSub: {
    fontSize: 12,
    color: "#94a3b8",
    textAlign: "center",
    paddingHorizontal: 20,
  },

  // Image preview
  imagePreviewContainer: {
    borderRadius: 12,
    overflow: "hidden",
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#cbd5e1",
  },
  imagePreview: {
    width: "100%",
    height: 200,
  },
  imageOverlayBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#f0fdf4",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: "#bbf7d0",
  },
  imageOverlayText: {
    fontSize: 13,
    color: "#15803d",
    fontWeight: "600",
  },
  multiPhotoHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: "#f0fdf4",
    borderBottomWidth: 1,
    borderBottomColor: "#dcfce7",
  },
  multiPhotoCountText: {
    color: "#15803d",
    fontWeight: "700",
    fontSize: 13,
  },
  clearAllPhotosText: {
    color: RED,
    fontWeight: "600",
    fontSize: 12,
  },
  multiPhotoScroll: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 10,
  },
  multiPhotoCard: {
    position: "relative",
    borderRadius: 10,
    overflow: "hidden",
    borderWidth: 1.5,
    borderColor: "#e2e8f0",
  },
  multiPhotoThumbnail: {
    width: 100,
    height: 100,
    borderRadius: 8,
  },
  photoIndexBadge: {
    position: "absolute",
    bottom: 4,
    left: 4,
    backgroundColor: "rgba(0,0,0,0.6)",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  photoIndexBadgeText: {
    color: WHITE,
    fontSize: 10,
    fontWeight: "bold",
  },
  deletePhotoChipBtn: {
    position: "absolute",
    top: 4,
    right: 4,
    backgroundColor: WHITE,
    borderRadius: 10,
  },
  removePhotoBtnText: {
    color: RED,
    fontWeight: "600",
    fontSize: 13,
  },

  // Camera / Gallery picker buttons
  pickerBtnsRow: {
    flexDirection: "row",
    gap: 12,
  },
  cameraBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: GREEN_MID,
    borderRadius: 12,
    paddingVertical: 13,
    shadowColor: GREEN_DARK,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  cameraBtnText: {
    color: WHITE,
    fontWeight: "700",
    fontSize: 15,
  },
  galleryBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: WHITE,
    borderRadius: 12,
    paddingVertical: 13,
    borderWidth: 1.5,
    borderColor: GREEN_MID,
  },
  galleryBtnText: {
    color: GREEN_MID,
    fontWeight: "700",
    fontSize: 15,
  },

  // Save Button
  saveButton: {
    backgroundColor: GREEN_MID,
    borderRadius: 12,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  saveButtonText: {
    color: WHITE,
    fontSize: 16,
    fontWeight: "600",
  },
  datePillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#e8f5e9',
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 15,
    marginTop: 6,
    marginBottom: 10,
    gap: 6,
  },
  datePillText: {
    fontSize: 13,
    color: GREEN_MID,
    fontWeight: '600',
  },
  markedNoticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 12,
    gap: 8,
  },
  markedNoticeText: {
    fontSize: 12,
    color: '#065f46',
    flex: 1,
    fontWeight: '500',
  },
});