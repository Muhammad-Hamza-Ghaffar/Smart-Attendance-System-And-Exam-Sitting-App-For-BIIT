using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace SmartAttendance_API.Models
{
    [Table("TimeTable")]
    public class TimeTable
    {
        [Key]
        [DatabaseGenerated(DatabaseGeneratedOption.None)]
        public int timetable_id { get; set; }

        public int? sec_id { get; set; }

        [Required]
        [StringLength(50)]
        public string Time { get; set; }

        [Required]
        [StringLength(20)]
        public string Day { get; set; }

        [Required]
        [StringLength(100)]
        public string venue { get; set; }

        public int? Tid { get; set; }

        public int? Assistant_Tid { get; set; }

        [Column(TypeName = "date")]
        public DateTime? semester_start_date { get; set; }
    }
}
