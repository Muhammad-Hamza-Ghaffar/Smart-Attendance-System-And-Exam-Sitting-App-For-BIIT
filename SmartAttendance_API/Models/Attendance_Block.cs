using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace SmartAttendance_API.Models
{
    [Table("Attendance_Block")]
    public class Attendance_Block
    {
        [Key]
        [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
        public int Bid { get; set; }

        [Required]
        [StringLength(64)]
        public string hash_data { get; set; }

        public int? PreviousBid { get; set; }
    }
}
