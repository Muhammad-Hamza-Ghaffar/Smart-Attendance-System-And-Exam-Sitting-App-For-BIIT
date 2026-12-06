using System.Data.Entity;

namespace SmartAttendance_API.Models
{
    // Database Context - Entity Framework Database First Mapping
    // SmartAttendanceSystem_DB database k tamam tables ko C# models k sath map karta hai.
    public class AppDbContext : DbContext
    {
        public AppDbContext() : base("name=DefaultConnection")
        {
            // Circular references aur serialization errors say bachnay k liye
            this.Configuration.LazyLoadingEnabled = false;
            this.Configuration.ProxyCreationEnabled = false;
        }

        public DbSet<Admin> Admins { get; set; }
        public DbSet<Student> Students { get; set; }
        public DbSet<Teacher> Teachers { get; set; }
        public DbSet<Session> Sessions { get; set; }
        public DbSet<Course> Courses { get; set; }
        public DbSet<Section> Sections { get; set; }
        public DbSet<TimeTable> TimeTables { get; set; }
        public DbSet<Enrollment> Enrollments { get; set; }
        public DbSet<Attendance> Attendances { get; set; }
        public DbSet<Attendance_Block> Attendance_Blocks { get; set; }
        public DbSet<AttendanceProof> AttendanceProofs { get; set; }
        public DbSet<RecheckRequest> RecheckRequests { get; set; }
        public DbSet<CancelledClass> CancelledClasses { get; set; }
        public DbSet<Notification> Notifications { get; set; }
        public DbSet<SwapRequest> SwapRequests { get; set; }
        public DbSet<DateSheet> DateSheets { get; set; }
        public DbSet<GraderAllocator> GraderAllocators { get; set; }
        public DbSet<RescheduleRequest> RescheduleRequests { get; set; }
        public DbSet<DismissedAlert> DismissedAlerts { get; set; }
        public DbSet<AcademicCalendar> AcademicCalendars { get; set; }
        public DbSet<DayScheduleOverride> DayScheduleOverrides { get; set; }
    }
}
