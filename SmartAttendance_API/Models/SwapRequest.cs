using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace SmartAttendance_API.Models
{
    [Table("SwapRequest")]
    public class SwapRequest
    {
        [Key]
        [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
        public int swap_id { get; set; }

        public int? requester_tid { get; set; }

        public int? target_tid { get; set; }

        public int? sec_id { get; set; }

        public int? target_sec_id { get; set; }

        [Required]
        [Column(TypeName = "date")]
        public DateTime swap_date { get; set; }

        [StringLength(20)]
        public string status { get; set; }

        public DateTime? created_at { get; set; }

        public bool? is_cleared_teacher { get; set; }
    }
}
