using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace SmartAttendance_API.Models
{
    [Table("DateSheet")]
    public class DateSheet
    {
        [Key]
        [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
        public int datesheet_id { get; set; }

        [Required]
        [StringLength(100)]
        public string paper_name { get; set; }

        [Required]
        [StringLength(20)]
        public string course_code { get; set; }

        [Required]
        [Column(TypeName = "date")]
        public DateTime exam_date { get; set; }

        [Required]
        [StringLength(50)]
        public string timing { get; set; }

        [Required]
        [StringLength(20)]
        public string shift { get; set; }

        [Required]
        [StringLength(100)]
        public string venue { get; set; }

        [Required]
        [StringLength(20)]
        public string venue_type { get; set; }

        [Required]
        [StringLength(50)]
        public string block { get; set; }

        [Required]
        [StringLength(100)]
        public string invigilator { get; set; }

        [Required]
        [StringLength(20)]
        public string seat_no { get; set; }

        [NotMapped]
        public int? course_id { get; set; }

        [NotMapped]
        public int? sec_id { get; set; }
    }
}
