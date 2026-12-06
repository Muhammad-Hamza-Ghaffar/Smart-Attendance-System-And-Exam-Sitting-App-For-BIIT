import React, { useState, useMemo } from "react";
import {
  SafeAreaView,
  Text,
  View,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  ScrollView,
  FlatList,
  TextInput,
  Platform,
} from "react-native";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";

const GREEN_DARK = "#176734";
const GREEN_MID = "#0e7245";
const WHITE = "#ffffff";
const RED_PRIMARY = "#dc2626";
const RED_DARK = "#991b1b";
const RED_LIGHT = "#fef2f2";
const RED_BORDER = "#fca5a5";
const GRAY_TEXT = "#6b7280";
const BLACK_TEXT = "#111827";

const AdminSeatingPlanScreen = ({ navigation, route }) => {
  const seatingResult = route?.params?.seatingResult || null;
  const rooms = useMemo(() => seatingResult?.rooms || [], [seatingResult]);

  // -1 means "All Rooms", 0..n-1 means specific room index
  const [selectedRoomIdx, setSelectedRoomIdx] = useState(rooms.length > 0 ? 0 : -1);
  const [roomDropdownOpen, setRoomDropdownOpen] = useState(false);
  // 'all' | 'short' | 'eligible'
  const [filterMode, setFilterMode] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  const activeRoom = selectedRoomIdx >= 0 ? rooms[selectedRoomIdx] : null;

  const baseSeats = useMemo(() => {
    if (!rooms.length) return [];
    if (selectedRoomIdx === -1) {
      return rooms.flatMap((rm) =>
        (rm.seats || []).map((st) => ({
          ...st,
          roomName: rm.room,
          roomDate: rm.date,
          roomTime: rm.time,
        }))
      );
    }
    if (!activeRoom) return [];
    return (activeRoom.seats || []).map((st) => ({
      ...st,
      roomName: activeRoom.room,
      roomDate: activeRoom.date,
      roomTime: activeRoom.time,
    }));
  }, [rooms, selectedRoomIdx, activeRoom]);

  const counts = useMemo(() => {
    const total = baseSeats.length;
    const short = baseSeats.filter((s) => s.isShortAttendance).length;
    const eligible = total - short;
    return { total, short, eligible };
  }, [baseSeats]);

  const filteredSeats = useMemo(() => {
    let list = baseSeats;
    if (filterMode === "short") {
      list = list.filter((s) => s.isShortAttendance);
    } else if (filterMode === "eligible") {
      list = list.filter((s) => !s.isShortAttendance);
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter((s) => {
        const reg = (s.regNo || "").toLowerCase();
        const sec = (s.section || "").toLowerCase();
        const course = (s.courseName || "").toLowerCase();
        const code = (s.courseCode || "").toLowerCase();
        const seat = (s.seatNo || "").toLowerCase();
        const row = (s.rowLabel || "").toLowerCase();
        const rm = (s.roomName || "").toLowerCase();
        return (
          reg.includes(q) ||
          sec.includes(q) ||
          course.includes(q) ||
          code.includes(q) ||
          seat.includes(q) ||
          row.includes(q) ||
          rm.includes(q)
        );
      });
    }
    return list;
  }, [baseSeats, filterMode, searchQuery]);

  const renderSeatCard = ({ item: st }) => {
    const isShort = Boolean(st.isShortAttendance);
    const hasAttendance = st.total > 0;

    return (
      <View
        style={[
          styles.seatCard,
          isShort ? styles.seatCardShort : styles.seatCardNormal,
          { borderLeftColor: isShort ? RED_PRIMARY : hasAttendance ? "#16a34a" : "#9ca3af" },
        ]}
      >
        <View style={styles.seatCardLeft}>
          <View style={styles.regRow}>
            {isShort && (
              <MaterialCommunityIcons
                name="alert-circle"
                size={17}
                color={RED_PRIMARY}
                style={{ marginRight: 5 }}
              />
            )}
            <Text style={[styles.regText, isShort && styles.regTextShort]}>
              {st.regNo || "Unknown Reg No"}
            </Text>
            {!!st.section && (
              <View style={[styles.sectionBadge, isShort && styles.sectionBadgeShort]}>
                <Text style={[styles.sectionBadgeText, isShort && styles.sectionBadgeTextShort]}>
                  {st.section}
                </Text>
              </View>
            )}
          </View>

          <Text style={[styles.courseText, isShort && { color: "#7f1d1d" }]} numberOfLines={2}>
            {st.courseName || "Course N/A"}
            {st.courseCode ? ` (${st.courseCode})` : ""}
          </Text>

          <View style={styles.metaRow}>
            {selectedRoomIdx === -1 && !!st.roomName && (
              <View style={styles.metaChip}>
                <MaterialCommunityIcons name="door" size={12} color={GRAY_TEXT} />
                <Text style={styles.metaChipText}>{st.roomName}</Text>
              </View>
            )}
            <View style={styles.metaChip}>
              <MaterialCommunityIcons name="chair-school" size={12} color={GRAY_TEXT} />
              <Text style={styles.metaChipText}>
                {st.rowLabel ? `${st.rowLabel} • ` : ""}Seat {st.seatNo || "-"}
              </Text>
            </View>
            <View style={styles.metaChip}>
              <MaterialCommunityIcons
                name="calendar-check"
                size={12}
                color={isShort ? RED_PRIMARY : GRAY_TEXT}
              />
              <Text style={[styles.metaChipText, isShort && { color: RED_DARK, fontWeight: "700" }]}>
                {hasAttendance ? `${st.attended}/${st.total} Classes` : "No Att. Record"}
              </Text>
            </View>
          </View>
        </View>

        <View
          style={[
            styles.statusPill,
            isShort
              ? styles.statusPillShort
              : hasAttendance
                ? styles.statusPillEligible
                : styles.statusPillNA,
          ]}
        >
          <Text style={styles.statusPercentText}>
            {hasAttendance && st.percent !== null && st.percent !== undefined
              ? `${st.percent}%`
              : "N/A"}
          </Text>
          <Text style={styles.statusLabelText}>
            {isShort ? "SHORT" : hasAttendance ? "ELIGIBLE" : "NO DATA"}
          </Text>
        </View>
      </View>
    );
  };

  if (!seatingResult) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor={GREEN_DARK} />
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <MaterialCommunityIcons name="arrow-left" size={24} color={WHITE} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Sitting Plan Report</Text>
          <View style={{ width: 32 }} />
        </View>
        <View style={styles.emptyContainer}>
          <MaterialCommunityIcons name="chair-school" size={56} color="#9ca3af" />
          <Text style={styles.emptyTitle}>No Sitting Plan Data</Text>
          <Text style={styles.emptySubtitle}>
            Please upload a sitting plan file from the Admin Dashboard first.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={GREEN_DARK} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={WHITE} />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 8 }}>
          <Text style={styles.headerTitle}>Sitting Plan Report</Text>
          <Text style={styles.headerSubtitle}>
            {rooms.length} {rooms.length === 1 ? "Room" : "Rooms"} • Min Attendance{" "}
            {seatingResult.minPercentage ?? 75}%
          </Text>
        </View>
      </View>

      {/* Summary Stats */}
      <View style={styles.summaryRow}>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryValue}>{seatingResult.totalSeats ?? 0}</Text>
          <Text style={styles.summaryLabel}>Total Seats</Text>
        </View>
        <View
          style={[
            styles.summaryCard,
            (seatingResult.shortCount || 0) > 0 && styles.summaryCardRed,
          ]}
        >
          <Text
            style={[
              styles.summaryValue,
              (seatingResult.shortCount || 0) > 0 && { color: RED_PRIMARY },
            ]}
          >
            {seatingResult.shortCount ?? 0}
          </Text>
          <Text
            style={[
              styles.summaryLabel,
              (seatingResult.shortCount || 0) > 0 && { color: RED_DARK },
            ]}
          >
            Short Attendance
          </Text>
        </View>
        <View style={styles.summaryCard}>
          <Text style={[styles.summaryValue, { color: GREEN_DARK }]}>
            {seatingResult.minPercentage ?? 75}%
          </Text>
          <Text style={styles.summaryLabel}>Required</Text>
        </View>
      </View>

      {/* Search Bar */}
      <View style={styles.searchWrap}>
        <MaterialCommunityIcons name="magnify" size={20} color={GRAY_TEXT} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search Reg No, Course, Section, Seat..."
          placeholderTextColor="#9ca3af"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery("")}>
            <MaterialCommunityIcons name="close-circle" size={18} color={GRAY_TEXT} />
          </TouchableOpacity>
        )}
      </View>

      {/* Filter Tabs */}
      <View style={styles.filterRow}>
        <TouchableOpacity
          onPress={() => setFilterMode("all")}
          style={[styles.filterTab, filterMode === "all" && styles.filterTabAllActive]}
        >
          <Text
            style={[
              styles.filterTabText,
              filterMode === "all" && styles.filterTabTextActive,
            ]}
          >
            All ({counts.total})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setFilterMode("short")}
          style={[styles.filterTab, filterMode === "short" && styles.filterTabShortActive]}
        >
          <Text
            style={[
              styles.filterTabText,
              filterMode === "short" && styles.filterTabTextActive,
              filterMode !== "short" && counts.short > 0 && { color: RED_PRIMARY },
            ]}
          >
            Short ({counts.short})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setFilterMode("eligible")}
          style={[
            styles.filterTab,
            filterMode === "eligible" && styles.filterTabEligibleActive,
          ]}
        >
          <Text
            style={[
              styles.filterTabText,
              filterMode === "eligible" && styles.filterTabTextActive,
            ]}
          >
            Eligible ({counts.eligible})
          </Text>
        </TouchableOpacity>
      </View>

      {/* Room Dropdown Selector */}
      {rooms.length > 0 && (
        <View style={styles.dropdownContainer}>
          <TouchableOpacity
            onPress={() => setRoomDropdownOpen((prev) => !prev)}
            style={styles.dropdownTrigger}
            activeOpacity={0.8}
          >
            <View style={styles.dropdownTriggerLeft}>
              <MaterialCommunityIcons name="door" size={18} color={GREEN_DARK} />
              <Text style={styles.dropdownTriggerText} numberOfLines={1}>
                {selectedRoomIdx === -1
                  ? `All Rooms (${seatingResult.totalSeats ?? 0} Seats)`
                  : `${activeRoom?.room || "Room"}${
                      (activeRoom?.shortCount || 0) > 0
                        ? ` (${activeRoom.shortCount} Short)`
                        : ` (${activeRoom?.totalSeats ?? 0} Seats)`
                    }`}
              </Text>
            </View>
            <MaterialCommunityIcons
              name={roomDropdownOpen ? "chevron-up" : "chevron-down"}
              size={22}
              color={GRAY_TEXT}
            />
          </TouchableOpacity>

          {roomDropdownOpen && (
            <View style={styles.dropdownMenu}>
              <ScrollView style={styles.dropdownScroll} nestedScrollEnabled>
                <TouchableOpacity
                  onPress={() => {
                    setSelectedRoomIdx(-1);
                    setRoomDropdownOpen(false);
                  }}
                  style={[
                    styles.dropdownItem,
                    selectedRoomIdx === -1 && styles.dropdownItemActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.dropdownItemText,
                      selectedRoomIdx === -1 && styles.dropdownItemTextActive,
                    ]}
                  >
                    All Rooms ({seatingResult.totalSeats ?? 0} Seats)
                  </Text>
                  {(seatingResult.shortCount || 0) > 0 && (
                    <View style={styles.dropdownShortBadge}>
                      <Text style={styles.dropdownShortBadgeText}>
                        {seatingResult.shortCount} Short
                      </Text>
                    </View>
                  )}
                </TouchableOpacity>

                {rooms.map((rm, idx) => {
                  const active = idx === selectedRoomIdx;
                  const hasShort = (rm.shortCount || 0) > 0;
                  return (
                    <TouchableOpacity
                      key={`${rm.room}_${idx}`}
                      onPress={() => {
                        setSelectedRoomIdx(idx);
                        setRoomDropdownOpen(false);
                      }}
                      style={[
                        styles.dropdownItem,
                        active && styles.dropdownItemActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.dropdownItemText,
                          active && styles.dropdownItemTextActive,
                        ]}
                      >
                        {rm.room} ({rm.totalSeats ?? 0} Seats)
                      </Text>
                      {hasShort && (
                        <View style={styles.dropdownShortBadge}>
                          <Text style={styles.dropdownShortBadgeText}>
                            {rm.shortCount} Short
                          </Text>
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          )}
        </View>
      )}

      {/* Active Room Info Bar */}
      {activeRoom && (
        <View style={styles.roomInfoBar}>
          <Text style={styles.roomInfoTitle}>{activeRoom.room}</Text>
          <Text style={styles.roomInfoMeta}>
            {[activeRoom.date, activeRoom.time, `${filteredSeats.length} shown`]
              .filter(Boolean)
              .join(" • ")}
          </Text>
        </View>
      )}

      {/* Seats List */}
      <FlatList
        data={filteredSeats}
        keyExtractor={(item, idx) => `${item.roomName || ""}_${item.regNo}_${item.seatNo}_${idx}`}
        renderItem={renderSeatCard}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <MaterialCommunityIcons
              name={filterMode === "short" ? "check-circle-outline" : "magnify-close"}
              size={46}
              color={filterMode === "short" ? "#16a34a" : "#9ca3af"}
            />
            <Text style={styles.emptyTitle}>
              {filterMode === "short"
                ? "No Short Attendance Students"
                : "No Matching Records"}
            </Text>
            <Text style={styles.emptySubtitle}>
              {filterMode === "short"
                ? activeRoom
                  ? `All students in ${activeRoom.room} meet the attendance requirement.`
                  : "All students meet the attendance requirement."
                : "Try adjusting your search or filter."}
            </Text>
          </View>
        }
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f3f4f6",
  },
  header: {
    backgroundColor: GREEN_DARK,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingTop: Platform.OS === "android" ? (StatusBar.currentHeight || 28) + 14 : 16,
    paddingBottom: 14,
    elevation: 4,
  },
  backBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.14)",
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: WHITE,
  },
  headerSubtitle: {
    fontSize: 12,
    color: "rgba(255,255,255,0.85)",
    marginTop: 2,
  },
  summaryRow: {
    flexDirection: "row",
    paddingHorizontal: 12,
    paddingTop: 12,
    gap: 8,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: WHITE,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#e5e7eb",
  },
  summaryCardRed: {
    backgroundColor: RED_LIGHT,
    borderColor: RED_BORDER,
  },
  summaryValue: {
    fontSize: 18,
    fontWeight: "800",
    color: BLACK_TEXT,
  },
  summaryLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: GRAY_TEXT,
    marginTop: 2,
  },
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: WHITE,
    marginHorizontal: 12,
    marginTop: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#d1d5db",
    height: 42,
  },
  searchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 13.5,
    color: BLACK_TEXT,
    paddingVertical: 0,
  },
  filterRow: {
    flexDirection: "row",
    marginHorizontal: 12,
    marginTop: 10,
    gap: 8,
  },
  filterTab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: "center",
    backgroundColor: WHITE,
    borderWidth: 1,
    borderColor: "#d1d5db",
  },
  filterTabAllActive: {
    backgroundColor: GREEN_DARK,
    borderColor: GREEN_DARK,
  },
  filterTabShortActive: {
    backgroundColor: RED_PRIMARY,
    borderColor: RED_PRIMARY,
  },
  filterTabEligibleActive: {
    backgroundColor: GREEN_MID,
    borderColor: GREEN_MID,
  },
  filterTabText: {
    fontSize: 12.5,
    fontWeight: "700",
    color: "#374151",
  },
  filterTabTextActive: {
    color: WHITE,
  },
  dropdownContainer: {
    marginHorizontal: 12,
    marginTop: 10,
    zIndex: 20,
  },
  dropdownTrigger: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: WHITE,
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  dropdownTriggerLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    gap: 8,
  },
  dropdownTriggerText: {
    fontSize: 13.5,
    fontWeight: "700",
    color: BLACK_TEXT,
    flex: 1,
  },
  dropdownMenu: {
    marginTop: 4,
    backgroundColor: WHITE,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#d1d5db",
    maxHeight: 220,
    elevation: 4,
    overflow: "hidden",
  },
  dropdownScroll: {
    maxHeight: 220,
  },
  dropdownItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: "#f3f4f6",
  },
  dropdownItemActive: {
    backgroundColor: "#ecfdf5",
  },
  dropdownItemText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#374151",
    flex: 1,
  },
  dropdownItemTextActive: {
    color: GREEN_DARK,
    fontWeight: "700",
  },
  dropdownShortBadge: {
    backgroundColor: RED_LIGHT,
    borderWidth: 1,
    borderColor: RED_BORDER,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    marginLeft: 8,
  },
  dropdownShortBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: RED_PRIMARY,
  },
  roomInfoBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginHorizontal: 12,
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: "#e5e7eb",
    borderRadius: 8,
  },
  roomInfoTitle: {
    fontSize: 13.5,
    fontWeight: "700",
    color: BLACK_TEXT,
  },
  roomInfoMeta: {
    fontSize: 12,
    color: "#4b5563",
    fontWeight: "500",
  },
  listContent: {
    padding: 12,
    paddingBottom: 28,
  },
  seatCard: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 12,
    borderRadius: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderLeftWidth: 5,
    elevation: 1,
  },
  seatCardShort: {
    backgroundColor: RED_LIGHT,
    borderColor: RED_BORDER,
  },
  seatCardNormal: {
    backgroundColor: WHITE,
    borderColor: "#e5e7eb",
  },
  seatCardLeft: {
    flex: 1,
    marginRight: 10,
  },
  regRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
  },
  regText: {
    fontSize: 15,
    fontWeight: "800",
    color: BLACK_TEXT,
  },
  regTextShort: {
    color: RED_DARK,
  },
  sectionBadge: {
    marginLeft: 8,
    backgroundColor: "#e5e7eb",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  sectionBadgeShort: {
    backgroundColor: "#fecaca",
  },
  sectionBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#374151",
  },
  sectionBadgeTextShort: {
    color: RED_DARK,
  },
  courseText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#374151",
    marginTop: 4,
  },
  metaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginTop: 6,
    gap: 8,
  },
  metaChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  metaChipText: {
    fontSize: 11.5,
    color: GRAY_TEXT,
    fontWeight: "500",
  },
  statusPill: {
    minWidth: 74,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  statusPillShort: {
    backgroundColor: RED_PRIMARY,
  },
  statusPillEligible: {
    backgroundColor: "#16a34a",
  },
  statusPillNA: {
    backgroundColor: "#9ca3af",
  },
  statusPercentText: {
    color: WHITE,
    fontSize: 14,
    fontWeight: "800",
  },
  statusLabelText: {
    color: WHITE,
    fontSize: 9.5,
    fontWeight: "800",
    marginTop: 1,
    letterSpacing: 0.4,
  },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 48,
    paddingHorizontal: 24,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#374151",
    marginTop: 10,
  },
  emptySubtitle: {
    fontSize: 13,
    color: GRAY_TEXT,
    textAlign: "center",
    marginTop: 4,
  },
});

export default AdminSeatingPlanScreen;

