// src/utils/timetableRules.js

/**
 * Normalizes a timetable slot into one of: 'online', 'lab', or 'lt'.
 * Online is checked first so online classes/labs are never treated as swappable.
 */
export const getSlotCategory = (item) => {
    if (!item) return 'lt';

    const slotType = String(item.SlotType || item.slot_type || item.ClassType || '').toLowerCase();
    const room = String(item.Room || item.Venue || item.room || '').toLowerCase();
    const slotLabel = String(item.SlotLabel || item.slot_label || '').toLowerCase();

    if (
        slotType.includes('online') ||
        room.includes('online') ||
        slotLabel.includes('online')
    ) {
        return 'online';
    }

    if (
        slotType.includes('lab') ||
        room.includes('lab') ||
        slotLabel.includes('lab')
    ) {
        return 'lab';
    }

    return 'lt';
};

/**
 * Online classes cannot be swapped. Only Lab and LT classes are swappable.
 */
export const canSwapSlot = (item) => {
    if (!item) return false;
    return getSlotCategory(item) !== 'online';
};

/**
 * Lab can only be swapped with Lab, and LT can only be swapped with LT.
 */
export const isValidSwapPair = (sourceItem, targetSlot) => {
    if (!canSwapSlot(sourceItem) || !canSwapSlot(targetSlot)) {
        return false;
    }
    return getSlotCategory(sourceItem) === getSlotCategory(targetSlot);
};

/**
 * Filters candidate swap slots from the API to enforce:
 * - No online classes
 * - Lab <-> Lab only
 * - LT <-> LT only
 */
export const filterEligibleSwapSlots = (sourceItem, candidateSlots = []) => {
    if (!canSwapSlot(sourceItem) || !Array.isArray(candidateSlots)) {
        return [];
    }
    const sourceCategory = getSlotCategory(sourceItem);
    return candidateSlots.filter(
        (slot) => canSwapSlot(slot) && getSlotCategory(slot) === sourceCategory
    );
};

/**
 * Defensive frontend filter for teacher timetable:
 * - Junior Lecturers only teach Labs (solo lab or combine lab with senior teacher), never LT.
 * - Excludes non-combined slots explicitly belonging to a different TeacherId.
 */
export const filterTeacherTimetable = (slots = [], user = null, activeTeacherId = null) => {
    if (!Array.isArray(slots)) return [];

    const roleText = [
        user?.Role,
        user?.role,
        user?.Designation,
        user?.designation,
        user?.TeacherType,
        user?.teacherType,
        user?.Rank,
        user?.rank,
    ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

    const hasJuniorRoleInSlots = slots.some((s) =>
        String(s?.MyRole || '').toLowerCase().includes('junior')
    );
    const hasSeniorRoleInSlots = slots.some((s) =>
        String(s?.MyRole || '').toLowerCase().includes('senior')
    );

    const isJuniorUser =
        Boolean(user?.IsJunior || user?.isJunior || user?.IsJuniorLecturer) ||
        roleText.includes('junior') ||
        (hasJuniorRoleInSlots && !hasSeniorRoleInSlots);

    return slots.filter((item) => {
        if (!item) return false;

        const category = getSlotCategory(item);
        const myRole = String(item.MyRole || '').toLowerCase();

        // Junior Lecturers are only in Lab (solo or combine), never in LT
        if ((isJuniorUser || myRole.includes('junior')) && category === 'lt') {
            return false;
        }

        // Exclude non-combined slots explicitly assigned to a different teacher ID
        if (activeTeacherId != null && !item.IsCombineTeachers) {
            const slotTeacherId = item.TeacherId ?? item.Tid ?? item.teacherId;
            if (slotTeacherId != null && String(slotTeacherId) !== String(activeTeacherId)) {
                return false;
            }
        }

        return true;
    });
};

