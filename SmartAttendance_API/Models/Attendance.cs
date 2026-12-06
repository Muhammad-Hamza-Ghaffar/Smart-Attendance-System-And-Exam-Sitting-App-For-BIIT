using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace SmartAttendance_API.Models
{
    [Table("Attendance")]
    public class Attendance
    {
        [Key]
        [DatabaseGenerated(DatabaseGeneratedOption.None)]
        public int att_id { get; set; }

        public int? Eid { get; set; }

        [Required]
        [Column(TypeName = "date")]
        public DateTime att_date { get; set; }

        [Required]
        [StringLength(20)]
        public string status { get; set; }

        [StringLength(500)]
        public string picture_proof { get; set; }

        public int? Bid { get; set; }

        public int? timetable_id { get; set; }

        public int? week_no { get; set; }
    }
}
