import {
  getSlotCategory,
  canSwapSlot,
  isValidSwapPair,
  filterEligibleSwapSlots,
  filterTeacherTimetable,
} from '../src/utils/timetableRules';

describe('timetableRules', () => {
  describe('getSlotCategory', () => {
    it('identifies online classes from SlotType, Room, or SlotLabel', () => {
      expect(getSlotCategory({ SlotType: 'Online', Room: 'Zoom' })).toBe('online');
      expect(getSlotCategory({ SlotType: 'LT', Room: 'Online' })).toBe('online');
      expect(getSlotCategory({ SlotType: 'Lab', Room: 'Online Lab' })).toBe('online');
      expect(getSlotCategory({ SlotLabel: 'Online Class' })).toBe('online');
    });

    it('identifies lab classes', () => {
      expect(getSlotCategory({ SlotType: 'Lab', Room: 'Lab-1' })).toBe('lab');
      expect(getSlotCategory({ Room: 'Computer Lab 2' })).toBe('lab');
      expect(getSlotCategory({ SlotLabel: 'Solo Lab' })).toBe('lab');
    });

    it('defaults non-online, non-lab classes to lt', () => {
      expect(getSlotCategory({ SlotType: 'LT', Room: 'LT-1' })).toBe('lt');
      expect(getSlotCategory({ SlotType: 'Lecture', Room: 'Room 101' })).toBe('lt');
    });
  });

  describe('swap rules', () => {
    const lab1 = { Id: 1, SlotType: 'Lab', Room: 'Lab-1' };
    const lab2 = { Id: 2, SlotType: 'Lab', Room: 'Lab-2' };
    const lt1 = { Id: 3, SlotType: 'LT', Room: 'LT-1' };
    const lt2 = { Id: 4, SlotType: 'LT', Room: 'LT-2' };
    const online1 = { Id: 5, SlotType: 'Online', Room: 'Online' };

    it('disallows swapping online classes', () => {
      expect(canSwapSlot(online1)).toBe(false);
      expect(canSwapSlot(lab1)).toBe(true);
      expect(canSwapSlot(lt1)).toBe(true);
    });

    it('allows Lab <-> Lab and LT <-> LT only', () => {
      expect(isValidSwapPair(lab1, lab2)).toBe(true);
      expect(isValidSwapPair(lt1, lt2)).toBe(true);
      expect(isValidSwapPair(lab1, lt1)).toBe(false);
      expect(isValidSwapPair(lt1, lab1)).toBe(false);
      expect(isValidSwapPair(online1, lt1)).toBe(false);
      expect(isValidSwapPair(lt1, online1)).toBe(false);
    });

    it('filters eligible swap slots properly', () => {
      const candidates = [lab2, lt2, online1];
      expect(filterEligibleSwapSlots(lab1, candidates)).toEqual([lab2]);
      expect(filterEligibleSwapSlots(lt1, candidates)).toEqual([lt2]);
      expect(filterEligibleSwapSlots(online1, candidates)).toEqual([]);
    });
  });

  describe('filterTeacherTimetable', () => {
    const ltSlot = { Id: 1, SlotType: 'LT', Room: 'LT-1', MyRole: 'Junior Lecturer', TeacherId: 10 };
    const soloLabJunior = { Id: 2, SlotType: 'Lab', Room: 'Lab-1', IsCombineTeachers: false, TeacherId: 10 };
    const combineLabJunior = { Id: 3, SlotType: 'Lab', Room: 'Lab-2', IsCombineTeachers: true, MyRole: 'Junior Lecturer', TeacherId: 5 };
    const soloLabOtherTeacher = { Id: 4, SlotType: 'Lab', Room: 'Lab-3', IsCombineTeachers: false, TeacherId: 10 };

    it('removes LT slots for Junior Lecturer and keeps solo/combine labs', () => {
      const user = { id: 10, Designation: 'Junior Lecturer' };
      const result = filterTeacherTimetable([ltSlot, soloLabJunior, combineLabJunior], user, 10);
      expect(result).toEqual([soloLabJunior, combineLabJunior]);
    });

    it('removes non-combined slots belonging to another teacher ID', () => {
      const seniorUser = { id: 5, Designation: 'Senior Teacher' };
      const seniorLt = { Id: 10, SlotType: 'LT', Room: 'LT-1', TeacherId: 5 };
      const seniorCombineLab = { Id: 11, SlotType: 'Lab', Room: 'Lab-2', IsCombineTeachers: true, MyRole: 'Senior Teacher', TeacherId: 5 };

      const result = filterTeacherTimetable([seniorLt, seniorCombineLab, soloLabOtherTeacher], seniorUser, 5);
      expect(result).toEqual([seniorLt, seniorCombineLab]);
    });
  });
});

