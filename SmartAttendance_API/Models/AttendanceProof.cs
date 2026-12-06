using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace SmartAttendance_API.Models
{
    [Table("AttendanceProof")]
    public class AttendanceProof
    {
        [Key]
        [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
        public int proof_id { get; set; }

        public int? sec_id { get; set; }

        public int? Tid { get; set; }

        [Required]
        [Column(TypeName = "date")]
        public DateTime att_date { get; set; }

        [Required]
        [StringLength(500)]
        public string file_path { get; set; }

        [Required]
        [StringLength(200)]
        public string file_name { get; set; }

        [StringLength(100)]
        public string mime_type { get; set; }

        public DateTime? uploaded_at { get; set; }
    }
}
