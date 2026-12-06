using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace SmartAttendance_API.Models
{
    [Table("grader_allocator")]
    public class GraderAllocator
    {
        [Key]
        [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
        public int id { get; set; }

        [Required]
        [StringLength(50)]
        public string grader_sid { get; set; }

        [Required]
        public int Tid { get; set; }

        public int? sec_id { get; set; }

        public int? course_id { get; set; }

        public int? session_id { get; set; }

        [Column(TypeName = "date")]
        public DateTime? allocation_date { get; set; }

        [StringLength(50)]
        public string status { get; set; }
    }
}

