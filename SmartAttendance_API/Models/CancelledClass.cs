using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace SmartAttendance_API.Models
{
    [Table("CancelledClass")]
    public class CancelledClass
    {
        [Key]
        [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
        public int id { get; set; }

        public int? sec_id { get; set; }

        [Required]
        [Column(TypeName = "date")]
        public DateTime cancel_date { get; set; }

        [StringLength(100)]
        public string subject { get; set; }

        public int? Tid { get; set; }

        [StringLength(500)]
        public string reason { get; set; }
    }
}
