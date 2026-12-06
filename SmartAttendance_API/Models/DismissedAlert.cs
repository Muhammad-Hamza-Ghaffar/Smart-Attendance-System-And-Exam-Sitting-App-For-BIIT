using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace SmartAttendance_API.Models
{
    [Table("DismissedAlert")]
    public class DismissedAlert
    {
        [Key]
        [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
        public int id { get; set; }

        public int? tid { get; set; }

        [Required]
        [StringLength(200)]
        public string alert_key { get; set; }

        public DateTime? created_at { get; set; }
    }
}

