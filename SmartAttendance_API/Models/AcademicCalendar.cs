using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace SmartAttendance_API.Models
{
    [Table("AcademicCalendar")]
    public class AcademicCalendar
    {
        [Key]
        [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
        public int calendar_id { get; set; }

        [Required]
        [StringLength(100)]
        public string session_name { get; set; }

        [Required]
        [StringLength(200)]
        public string title { get; set; }

        [Required]
        [StringLength(50)]
        public string event_type { get; set; } // Semester, Exam, Holiday, StudentsWeek, Break

        [Column(TypeName = "date")]
        public DateTime start_date { get; set; }

        [Column(TypeName = "date")]
        public DateTime end_date { get; set; }

        public bool is_holiday { get; set; }

        public DateTime created_at { get; set; }
    }
}

