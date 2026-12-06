using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace SmartAttendance_API.Models
{
    [Table("Section")]
    public class Section
    {
        [Key]
        [DatabaseGenerated(DatabaseGeneratedOption.None)]
        public int sec_id { get; set; }

        [Required]
        [StringLength(50)]
        public string sec_name { get; set; }

        public int? course_id { get; set; }

        // Primary / Senior Teacher
        public int? Tid { get; set; }

        // Junior Lecturer / Lab Assistant (Dual-Teacher Co-Lab support)
        public int? Assistant_Tid { get; set; }

        public int? session_id { get; set; }
    }
}
